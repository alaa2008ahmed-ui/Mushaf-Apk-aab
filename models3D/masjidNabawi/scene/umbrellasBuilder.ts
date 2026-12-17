import * as THREE from 'three';
import { NABAWI_UMBRELLA_COORDS } from '../masjidNabawi3DData';
import type { NabawiSceneContext } from './typesAndContext';

export function buildUmbrellas(ctx: NabawiSceneContext): void {
  const {
    root,
    track,
    mergeStaticGeos,
    circleCols,
    occluderMeshes,
    _dummy,
    mats: {
      umbPlinthMat,
      goldMat,
      umbGraniteMat,
      umbFanMat,
      umbFanInnerMat,
      lampGlowMat,
      umbCapitalMat,
      umbGreyCollarMat,
      umbLanternGlassMat,
      ptfeCanopyTopMat,
      ptfeCanopyUnderMat,
      umbClosedSleeveMat,
      umbChampagneArmMat,
      ptfePeakTopMat,
      ptfePeakUnderMat,
      umbClosedCapMat,
    },
  } = ctx;

  // =========================================================================
  // STAGE 2: 250 GIANT RETRACTABLE UMBRELLAS (REAL-WORLD DESIGN + INSTANCED MESH)
  // =========================================================================
  const umbCount = NABAWI_UMBRELLA_COORDS.length;
  const totalArmPerSideCount = umbCount * 4;
  const totalStrutCount = umbCount * 8;

  // Alternating checkerboard heights (+0.55m / -0.40m) just like real Masjid an-Nabawi overlapping canopies
  const umbHeightShifts = NABAWI_UMBRELLA_COORDS.map(([ux, uz]) => {
    const gx = Math.round(ux / 14.0);
    const gz = Math.round(uz / 14.0);
    return ((gx + gz) & 1) === 0 ? 0.55 : -0.4;
  });

  // 1. Bright pure white marble chamfered ground plinth + gilded-bronze base & plinth-cap molding
  const plinthGeo = track(new THREE.CylinderGeometry(1.04, 1.16, 1.08, 8));
  plinthGeo.rotateY(Math.PI / 8);
  const umbPlinthInst = new THREE.InstancedMesh(plinthGeo, umbPlinthMat, umbCount);

  const plinthBronzeParts: THREE.BufferGeometry[] = [];
  const plinthBaseShoe = new THREE.CylinderGeometry(1.19, 1.24, 0.12, 8);
  plinthBaseShoe.rotateY(Math.PI / 8);
  plinthBaseShoe.translate(0, 0.06, 0);
  plinthBronzeParts.push(plinthBaseShoe);
  const plinthCapMolding = new THREE.CylinderGeometry(0.76, 1.07, 0.12, 8);
  plinthCapMolding.rotateY(Math.PI / 8);
  plinthCapMolding.translate(0, 1.12, 0);
  plinthBronzeParts.push(plinthCapMolding);
  const umbPlinthBronzeInst = new THREE.InstancedMesh(
    track(mergeStaticGeos(plinthBronzeParts)),
    goldMat,
    umbCount
  );

  // 2. Pure white Madinah marble octagonal column shaft + gilded-bronze capital-neck astragal collar
  const shaftGeo = track(new THREE.CylinderGeometry(0.56, 0.64, 5.8, 8));
  shaftGeo.rotateY(Math.PI / 8);
  const umbColInst = new THREE.InstancedMesh(shaftGeo, umbGraniteMat, umbCount);

  const capNeckParts: THREE.BufferGeometry[] = [];
  const neckCollarLower = new THREE.CylinderGeometry(0.66, 0.62, 0.11, 8);
  neckCollarLower.rotateY(Math.PI / 8);
  neckCollarLower.translate(0, 0.0, 0);
  capNeckParts.push(neckCollarLower);
  const neckTorus = new THREE.TorusGeometry(0.62, 0.045, 8, 16);
  neckTorus.rotateX(Math.PI / 2);
  neckTorus.translate(0, 0.075, 0);
  capNeckParts.push(neckTorus);
  const umbColCapNeckGoldInst = new THREE.InstancedMesh(
    track(mergeStaticGeos(capNeckParts)),
    goldMat,
    umbCount
  );

  // 3. Realistic Paired Open-Duct Circular Misting Fans (hollow bell shroud + top gooseneck bracket + 5-blade rotor + front mist ring)
  const fanTiltZ = -0.28; // ~16 deg gentle downward angle along plaza walkways
  const fanCenterX = 1.04;
  const fanShellParts: THREE.BufferGeometry[] = [];
  const shroudProfile = [
    new THREE.Vector2(0.42, 0.17),
    new THREE.Vector2(0.49, 0.16),
    new THREE.Vector2(0.51, 0.11),
    new THREE.Vector2(0.47, -0.14),
    new THREE.Vector2(0.37, -0.20),
    new THREE.Vector2(0.16, -0.18),
    new THREE.Vector2(0.16, -0.12),
    new THREE.Vector2(0.39, -0.10),
    new THREE.Vector2(0.42, 0.14),
    new THREE.Vector2(0.42, 0.17),
  ];
  const fanShroud = new THREE.LatheGeometry(shroudProfile, 22);
  fanShroud.rotateZ(-Math.PI / 2);
  fanShroud.rotateZ(fanTiltZ);
  fanShroud.translate(fanCenterX, 0, 0);
  fanShellParts.push(fanShroud);

  const clampCollar = new THREE.BoxGeometry(0.10, 0.42, 0.24);
  clampCollar.translate(0.57, 0.34, 0);
  fanShellParts.push(clampCollar);
  const topArm = new THREE.BoxGeometry(0.48, 0.11, 0.16);
  topArm.translate(0.80, 0.50, 0);
  fanShellParts.push(topArm);
  const dropNeck = new THREE.CylinderGeometry(0.085, 0.11, 0.16, 10);
  dropNeck.translate(1.01, 0.42, 0);
  fanShellParts.push(dropNeck);

  const fanShellGeo = track(mergeStaticGeos(fanShellParts));
  const umbFanShellInst = new THREE.InstancedMesh(fanShellGeo, umbFanMat, umbCount * 2);

  // Internal 5-blade rotor, motor nacelle pod & front concentric misting nozzle ring
  const fanInnerParts: THREE.BufferGeometry[] = [];
  const motorPod = new THREE.CylinderGeometry(0.105, 0.135, 0.24, 12);
  motorPod.rotateZ(-Math.PI / 2);
  motorPod.rotateZ(fanTiltZ);
  motorPod.translate(fanCenterX - 0.02, 0, 0);
  fanInnerParts.push(motorPod);

  for (let b = 0; b < 5; b++) {
    const bladeAng = (b / 5) * Math.PI * 2;
    const blade = new THREE.BoxGeometry(0.018, 0.11, 0.28);
    blade.rotateY(0.52);
    blade.translate(0, 0, 0.21);
    blade.rotateX(bladeAng);
    blade.rotateZ(fanTiltZ);
    blade.translate(fanCenterX - 0.02, 0, 0);
    fanInnerParts.push(blade);
  }

  const mistRing = new THREE.TorusGeometry(0.31, 0.015, 6, 20);
  mistRing.rotateY(Math.PI / 2);
  mistRing.rotateZ(fanTiltZ);
  mistRing.translate(fanCenterX + 0.12, -0.035, 0);
  fanInnerParts.push(mistRing);

  const spokeV = new THREE.BoxGeometry(0.016, 0.80, 0.018);
  spokeV.rotateZ(fanTiltZ);
  spokeV.translate(fanCenterX + 0.12, -0.035, 0);
  fanInnerParts.push(spokeV);

  const spokeH = new THREE.BoxGeometry(0.016, 0.018, 0.80);
  spokeH.rotateZ(fanTiltZ);
  spokeH.translate(fanCenterX + 0.12, -0.035, 0);
  fanInnerParts.push(spokeH);

  const fanInnerGeo = track(mergeStaticGeos(fanInnerParts));
  const umbFanInnerInst = new THREE.InstancedMesh(fanInnerGeo, umbFanInnerMat, umbCount * 2);

  // 3b. Mid-column White & Gold Directed Uplight Fixtures (mounted orthogonally on ±Z around y = 4.75m)
  const uplightWhiteParts: THREE.BufferGeometry[] = [];
  const uplightBelt = new THREE.CylinderGeometry(0.645, 0.645, 0.22, 8);
  uplightBelt.rotateY(Math.PI / 8);
  uplightWhiteParts.push(uplightBelt);

  const uplightGoldParts: THREE.BufferGeometry[] = [];
  const uplightGoldBandTop = new THREE.CylinderGeometry(0.66, 0.66, 0.04, 8);
  uplightGoldBandTop.rotateY(Math.PI / 8);
  uplightGoldBandTop.translate(0, 0.11, 0);
  uplightGoldParts.push(uplightGoldBandTop);
  const uplightGoldBandBot = new THREE.CylinderGeometry(0.66, 0.66, 0.04, 8);
  uplightGoldBandBot.rotateY(Math.PI / 8);
  uplightGoldBandBot.translate(0, -0.11, 0);
  uplightGoldParts.push(uplightGoldBandBot);

  const uplightLensParts: THREE.BufferGeometry[] = [];
  const uplightTilt = 0.42;
  for (const zSign of [1, -1]) {
    const bracketArm = new THREE.BoxGeometry(0.10, 0.09, 0.34);
    bracketArm.translate(0, 0.0, zSign * 0.72);
    uplightWhiteParts.push(bracketArm);

    const swivelDrum = new THREE.CylinderGeometry(0.065, 0.065, 0.14, 10);
    swivelDrum.rotateZ(Math.PI / 2);
    swivelDrum.translate(0, 0.02, zSign * 0.88);
    uplightGoldParts.push(swivelDrum);

    const lampBody = new THREE.CylinderGeometry(0.145, 0.10, 0.30, 14);
    lampBody.rotateX(zSign * uplightTilt);
    lampBody.translate(0, 0.14, zSign * 0.94);
    uplightWhiteParts.push(lampBody);

    const lampBezel = new THREE.CylinderGeometry(0.16, 0.15, 0.06, 14);
    lampBezel.rotateX(zSign * uplightTilt);
    lampBezel.translate(0, 0.29, zSign * (0.94 + Math.sin(uplightTilt) * 0.15));
    uplightGoldParts.push(lampBezel);

    const lampLens = new THREE.CylinderGeometry(0.132, 0.132, 0.025, 14);
    lampLens.rotateX(zSign * uplightTilt);
    lampLens.translate(0, 0.315, zSign * (0.94 + Math.sin(uplightTilt) * 0.16));
    uplightLensParts.push(lampLens);
  }
  const umbUplightWhiteInst = new THREE.InstancedMesh(
    track(mergeStaticGeos(uplightWhiteParts)),
    umbFanMat,
    umbCount
  );
  const umbUplightGoldInst = new THREE.InstancedMesh(
    track(mergeStaticGeos(uplightGoldParts)),
    goldMat,
    umbCount
  );
  const umbUplightLensInst = new THREE.InstancedMesh(
    track(mergeStaticGeos(uplightLensParts)),
    lampGlowMat,
    umbCount
  );

  // 4. Flared carved warm taupe stone capital with sculpted Arabesque medallions
  const capitalGeo = track(new THREE.CylinderGeometry(0.95, 0.57, 1.38, 8));
  capitalGeo.rotateY(Math.PI / 8);
  const umbCapitalInst = new THREE.InstancedMesh(capitalGeo, umbCapitalMat, umbCount);

  // 5. Deep slate-grey carved frieze collar block with sculpted rosettes + granite lantern core block
  const collarCoreParts: THREE.BufferGeometry[] = [];
  const greyCollarGeo = new THREE.CylinderGeometry(1.03, 0.99, 0.80, 8);
  greyCollarGeo.rotateY(Math.PI / 8);
  collarCoreParts.push(greyCollarGeo);
  const collarCoreGeo = track(mergeStaticGeos(collarCoreParts));
  const umbGreyCollarInst = new THREE.InstancedMesh(collarCoreGeo, umbGreyCollarMat, umbCount);

  const lanternStoneCore = track(new THREE.BoxGeometry(1.44, 1.56, 1.44));
  const umbLanternCoreInst = new THREE.InstancedMesh(lanternStoneCore, umbPlinthMat, umbCount);

  // 6. Four projecting bay-window louvered lantern panes (on +X, -X, +Z, -Z)
  const glassParts: THREE.BufferGeometry[] = [];
  const bayAngles = [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2];
  for (const ang of bayAngles) {
    const pane = new THREE.BoxGeometry(0.84, 1.18, 0.24);
    pane.translate(0, 0.02, 0.78);
    pane.rotateY(ang);
    glassParts.push(pane);
  }
  const lanternGlassGeo = track(mergeStaticGeos(glassParts));
  const umbLanternGlassInst = new THREE.InstancedMesh(
    lanternGlassGeo,
    umbLanternGlassMat,
    umbCount
  );

  // 7. Ornate golden lantern bay frames + flared pediment roofs + scalloped top crown collar
  const lanternGoldParts: THREE.BufferGeometry[] = [];
  for (const ang of bayAngles) {
    const frameL = new THREE.BoxGeometry(0.11, 1.34, 0.28);
    frameL.translate(-0.46, 0.02, 0.79);
    frameL.rotateY(ang);
    lanternGoldParts.push(frameL);

    const frameR = new THREE.BoxGeometry(0.11, 1.34, 0.28);
    frameR.translate(0.46, 0.02, 0.79);
    frameR.rotateY(ang);
    lanternGoldParts.push(frameR);

    const frameTop = new THREE.BoxGeometry(1.04, 0.12, 0.30);
    frameTop.translate(0, 0.65, 0.79);
    frameTop.rotateY(ang);
    lanternGoldParts.push(frameTop);

    const frameBot = new THREE.BoxGeometry(1.04, 0.12, 0.30);
    frameBot.translate(0, -0.60, 0.79);
    frameBot.rotateY(ang);
    lanternGoldParts.push(frameBot);

    const bayRoof = new THREE.CylinderGeometry(0.38, 0.62, 0.34, 4);
    bayRoof.rotateY(Math.PI / 4);
    bayRoof.translate(0, 0.88, 0.74);
    bayRoof.rotateY(ang);
    lanternGoldParts.push(bayRoof);
  }
  const topGoldenBelt = new THREE.BoxGeometry(1.66, 0.22, 1.66);
  topGoldenBelt.translate(0, 0.88, 0);
  lanternGoldParts.push(topGoldenBelt);
  const hoodPyramid = new THREE.CylinderGeometry(0.84, 1.18, 0.40, 8);
  hoodPyramid.rotateY(Math.PI / 8);
  hoodPyramid.translate(0, 1.14, 0);
  lanternGoldParts.push(hoodPyramid);
  const hubCollar = new THREE.CylinderGeometry(0.62, 0.86, 0.42, 8);
  hubCollar.rotateY(Math.PI / 8);
  hubCollar.translate(0, 1.44, 0);
  lanternGoldParts.push(hubCollar);

  for (let q = 0; q < 8; q++) {
    const yaw = (q * Math.PI) / 4;
    const clevisLug = new THREE.BoxGeometry(0.20, 0.20, 0.24);
    clevisLug.translate(0, 1.70, 0.55);
    clevisLug.rotateY(yaw);
    lanternGoldParts.push(clevisLug);

    const clevisPin = new THREE.CylinderGeometry(0.055, 0.055, 0.26, 10);
    clevisPin.rotateZ(Math.PI / 2);
    clevisPin.translate(0, 1.70, 0.56);
    clevisPin.rotateY(yaw);
    lanternGoldParts.push(clevisPin);
  }
  const lanternGoldGeo = track(mergeStaticGeos(lanternGoldParts));
  const umbLanternGoldInst = new THREE.InstancedMesh(lanternGoldGeo, goldMat, umbCount);

  // 8. Continuous Articulated Full-360° PTFE Canopy Mesh (8 pleated bays x 6 ang x 14 rad = 840 verts, 1 InstancedMesh draw call)
  const CANOPY_BAYS = 8;
  const CANOPY_ANG_SEGS = 6;
  const CANOPY_RAD_SEGS = 14;
  const CANOPY_COLS = CANOPY_ANG_SEGS + 1;
  const CANOPY_ROWS = CANOPY_RAD_SEGS + 1;
  const CANOPY_VERT_COUNT = CANOPY_BAYS * CANOPY_COLS * CANOPY_ROWS;

  const baySinArr = new Float32Array(CANOPY_BAYS * CANOPY_COLS);
  const bayCosArr = new Float32Array(CANOPY_BAYS * CANOPY_COLS);
  const bayWCardArr = new Float32Array(CANOPY_BAYS * CANOPY_COLS);
  const bayMidArr = new Float32Array(CANOPY_BAYS * CANOPY_COLS);
  const bayFluteArr = new Float32Array(CANOPY_BAYS * CANOPY_COLS);
  const bayEdgeOpenArr = new Float32Array(CANOPY_BAYS * CANOPY_COLS);
  const bayEdgeRatioArr = new Float32Array(CANOPY_BAYS * CANOPY_COLS);

  const buildArticulatedCanopyGeo = (): THREE.BufferGeometry => {
    const verts = new Float32Array(CANOPY_VERT_COUNT * 3);
    const uvs = new Float32Array(CANOPY_VERT_COUNT * 2);
    const indices: number[] = [];

    let uvPtr = 0;
    for (let b = 0; b < CANOPY_BAYS; b++) {
      const yaw0 = b * (Math.PI / 4);
      const isEven = (b & 1) === 0;
      const bayOffset = b * CANOPY_COLS * CANOPY_ROWS;

      for (let ia = 0; ia <= CANOPY_ANG_SEGS; ia++) {
        const s = ia / CANOPY_ANG_SEGS;
        const theta = yaw0 + s * (Math.PI / 4);
        const localTheta = isEven ? s * (Math.PI / 4) : (1 - s) * (Math.PI / 4);
        const wCard = isEven ? 1 - s : s;
        const midBay = Math.sin(s * Math.PI);
        const scallop = 1 - 0.036 * Math.sin(Math.abs(localTheta) * 4);
        const rEdgeOpen = (7.12 / Math.cos(localTheta)) * scallop;
        const rLinearTip = THREE.MathUtils.lerp(10.07, 7.125, wCard);

        const slot = b * CANOPY_COLS + ia;
        baySinArr[slot] = Math.sin(theta);
        bayCosArr[slot] = Math.cos(theta);
        bayWCardArr[slot] = wCard;
        bayMidArr[slot] = midBay;
        bayFluteArr[slot] = 0.11 * Math.abs(Math.sin(theta * 4));
        bayEdgeOpenArr[slot] = rEdgeOpen;
        bayEdgeRatioArr[slot] = rEdgeOpen / rLinearTip;
      }

      for (let ir = 0; ir <= CANOPY_RAD_SEGS; ir++) {
        const v = ir / CANOPY_RAD_SEGS;
        for (let ia = 0; ia <= CANOPY_ANG_SEGS; ia++) {
          const s = ia / CANOPY_ANG_SEGS;
          const uTex = isEven ? s * 0.5 : 0.5 + s * 0.5;
          uvs[uvPtr++] = uTex;
          uvs[uvPtr++] = v;
        }
      }

      for (let ir = 0; ir < CANOPY_RAD_SEGS; ir++) {
        for (let ia = 0; ia < CANOPY_ANG_SEGS; ia++) {
          const a = bayOffset + ir * CANOPY_COLS + ia;
          const bIdx = a + 1;
          const c = a + CANOPY_COLS;
          const d = c + 1;
          indices.push(a, bIdx, d, a, d, c);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return geo;
  };

  const canopyGeo = track(buildArticulatedCanopyGeo());
  const umbCanopyInst = new THREE.InstancedMesh(canopyGeo, ptfeCanopyTopMat, umbCount);
  const umbCanopyUnderInst = new THREE.InstancedMesh(canopyGeo, ptfeCanopyUnderMat, umbCount);

  // 9 & 10. Sculpted Fluted Articulated Outer Arm Casings (4 Cardinal + 4 Diagonal)
  const buildArticulatedArmCasingGeo = (): THREE.BufferGeometry => {
    const rings = [
      { z: 0.0, hw: 0.28, yCrest: 0.10, yEdge: 0.02, yBack: -0.07, v: 0.94 },
      { z: 0.06, hw: 0.355, yCrest: 0.21, yEdge: 0.03, yBack: -0.09, v: 0.88 },
      { z: 0.25, hw: 0.355, yCrest: 0.22, yEdge: 0.03, yBack: -0.09, v: 0.70 },
      { z: 0.65, hw: 0.355, yCrest: 0.20, yEdge: 0.02, yBack: -0.08, v: 0.32 },
      { z: 0.94, hw: 0.34, yCrest: 0.17, yEdge: 0.01, yBack: -0.07, v: 0.05 },
      { z: 1.0, hw: 0.26, yCrest: 0.08, yEdge: -0.01, yBack: -0.05, v: 0.0 },
    ];

    const verts: number[] = [];
    const uvs: number[] = [];
    const pushTri = (
      ax: number, ay: number, az: number, au: number, av: number,
      bx: number, by: number, bz: number, bu: number, bv: number,
      cx: number, cy: number, cz: number, cu: number, cv: number
    ) => {
      verts.push(ax, ay, az, bx, by, bz, cx, cy, cz);
      uvs.push(au, av, bu, bv, cu, cv);
    };

    const pushQuad = (
      p0: [number, number, number, number, number],
      p1: [number, number, number, number, number],
      p2: [number, number, number, number, number],
      p3: [number, number, number, number, number]
    ) => {
      pushTri(p0[0], p0[1], p0[2], p0[3], p0[4], p1[0], p1[1], p1[2], p1[3], p1[4], p2[0], p2[1], p2[2], p2[3], p2[4]);
      pushTri(p0[0], p0[1], p0[2], p0[3], p0[4], p2[0], p2[1], p2[2], p2[3], p2[4], p3[0], p3[1], p3[2], p3[3], p3[4]);
    };

    for (let r = 0; r < rings.length - 1; r++) {
      const a = rings[r];
      const b = rings[r + 1];
      const abwA = a.hw * 0.76;
      const abwB = b.hw * 0.76;

      pushQuad(
        [-a.hw, a.yEdge, a.z, 0.0625, a.v],
        [0, a.yCrest, a.z, 0.125, a.v],
        [0, b.yCrest, b.z, 0.125, b.v],
        [-b.hw, b.yEdge, b.z, 0.0625, b.v]
      );
      pushQuad(
        [0, a.yCrest, a.z, 0.125, a.v],
        [a.hw, a.yEdge, a.z, 0.1875, a.v],
        [b.hw, b.yEdge, b.z, 0.1875, b.v],
        [0, b.yCrest, b.z, 0.125, b.v]
      );
      pushQuad(
        [-abwA, a.yBack, a.z, 0.05, a.v],
        [-a.hw, a.yEdge, a.z, 0.0625, a.v],
        [-b.hw, b.yEdge, b.z, 0.0625, b.v],
        [-abwB, b.yBack, b.z, 0.05, b.v]
      );
      pushQuad(
        [a.hw, a.yEdge, a.z, 0.1875, a.v],
        [abwA, a.yBack, a.z, 0.20, a.v],
        [abwB, b.yBack, b.z, 0.20, b.v],
        [b.hw, b.yEdge, b.z, 0.1875, b.v]
      );
      pushQuad(
        [abwA, a.yBack, a.z, 0.04, 0.45],
        [-abwA, a.yBack, a.z, 0.04, 0.45],
        [-abwB, b.yBack, b.z, 0.04, 0.45],
        [abwB, b.yBack, b.z, 0.04, 0.45]
      );
    }

    const r0 = rings[0];
    pushTri(-r0.hw, r0.yEdge, r0.z, 0.06, 0.92, 0, r0.yCrest, r0.z, 0.125, 0.92, r0.hw, r0.yEdge, r0.z, 0.18, 0.92);
    const rN = rings[rings.length - 1];
    pushTri(rN.hw, rN.yEdge, rN.z, 0.18, 0.02, 0, rN.yCrest, rN.z, 0.125, 0.02, -rN.hw, rN.yEdge, rN.z, 0.06, 0.02);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    return geo;
  };
  const armCasingGeo = track(buildArticulatedArmCasingGeo());
  const umbCardArmInst = new THREE.InstancedMesh(armCasingGeo, umbClosedSleeveMat, totalArmPerSideCount);
  const umbDiagArmInst = new THREE.InstancedMesh(armCasingGeo, umbClosedSleeveMat, totalArmPerSideCount);

  // 11. Eight Unit-Length Diagonal Bracing Struts pivoting from collar (z=0) to moving shoulder (z=1)
  const buildUnitStrutGeo = (): THREE.BufferGeometry => {
    const strut = new THREE.BoxGeometry(0.14, 0.14, 1.0);
    strut.translate(0, 0, 0.5);
    return strut;
  };
  const umbStrutInst = new THREE.InstancedMesh(track(buildUnitStrutGeo()), umbChampagneArmMat, totalStrutCount);

  // 11b. Eight Gilded-Brass Hinged Shoulder Joints (at moving junction between white inner struts & outer arms)
  const buildShoulderJointGeo = (): THREE.BufferGeometry => {
    const parts: THREE.BufferGeometry[] = [];
    const block = new THREE.BoxGeometry(0.24, 0.22, 0.26);
    parts.push(block);
    const pin = new THREE.CylinderGeometry(0.065, 0.065, 0.30, 10);
    pin.rotateZ(Math.PI / 2);
    parts.push(pin);
    return mergeStaticGeos(parts);
  };
  const umbShoulderJointInst = new THREE.InstancedMesh(
    track(buildShoulderJointGeo()),
    goldMat,
    totalStrutCount
  );

  // 12. Raised Central Secondary 8-Pointed Star Tent Peak Canopy (Ivory PTFE Top + Turquoise & Gold Underside)
  const buildInnerStarPeakGeo = (): THREE.BufferGeometry => {
    const segs = 16;
    const verts: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    verts.push(0, 1.28, 0);
    uvs.push(0.5, 0);
    for (let i = 0; i <= segs; i++) {
      const ang = (i / segs) * Math.PI * 2;
      const isPeakArm = i % 2 === 0;
      const r = isPeakArm ? 2.75 : 2.02;
      const y = isPeakArm ? -0.06 : 0.08;
      verts.push(Math.sin(ang) * r, y, Math.cos(ang) * r);
      uvs.push((i % 4) / 4, 0.92);
    }
    for (let i = 1; i <= segs; i++) {
      indices.push(0, i, i + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  };
  const innerPeakGeo = track(buildInnerStarPeakGeo());
  const umbInnerPeakInst = new THREE.InstancedMesh(innerPeakGeo, ptfePeakTopMat, umbCount);
  const umbInnerPeakUnderInst = new THREE.InstancedMesh(innerPeakGeo, ptfePeakUnderMat, umbCount);

  // 13. Central Ornate Golden Finial Spire (crowns open star peak & closed obelisk cap)
  const spireParts: THREE.BufferGeometry[] = [];
  const spireBaseRing = new THREE.CylinderGeometry(0.42, 0.58, 0.18, 12);
  spireBaseRing.translate(0, 0.08, 0);
  spireParts.push(spireBaseRing);
  const spireOrbLower = new THREE.SphereGeometry(0.24, 12, 10);
  spireOrbLower.translate(0, 0.38, 0);
  spireParts.push(spireOrbLower);
  const spireNeck = new THREE.CylinderGeometry(0.10, 0.14, 0.24, 10);
  spireNeck.translate(0, 0.62, 0);
  spireParts.push(spireNeck);
  const spireOrbUpper = new THREE.SphereGeometry(0.15, 10, 8);
  spireOrbUpper.translate(0, 0.80, 0);
  spireParts.push(spireOrbUpper);
  const spireTip = new THREE.ConeGeometry(0.13, 0.96, 10);
  spireTip.translate(0, 1.32, 0);
  spireParts.push(spireTip);
  const umbSpireInst = new THREE.InstancedMesh(
    track(mergeStaticGeos(spireParts)),
    goldMat,
    umbCount
  );

  // 14. Dark Conical Fluted Shoulder Dome Cap (pivots flush with top of 8 vertical arm casings at y=0..0.96)
  const buildFlutedCapGeo = (): THREE.BufferGeometry => {
    const rings = [
      { y: 0.0, rRidge: 0.86, rValley: 0.64, v: 0.0 },
      { y: 0.55, rRidge: 0.55, rValley: 0.44, v: 0.62 },
      { y: 0.96, rRidge: 0.26, rValley: 0.22, v: 1.0 },
    ];
    const segs = 16;
    const verts: number[] = [];
    const uvs: number[] = [];
    const getRadius = (ring: { rRidge: number; rValley: number }, idx: number) =>
      idx % 2 === 0 ? ring.rRidge : ring.rValley;

    for (let r = 0; r < rings.length - 1; r++) {
      const r0 = rings[r];
      const r1 = rings[r + 1];
      for (let k = 0; k < segs; k++) {
        const kNext = k + 1;
        const a0 = (k / segs) * Math.PI * 2;
        const a1 = (kNext / segs) * Math.PI * 2;
        const u0 = k / segs;
        const u1 = kNext / segs;

        const rad00 = getRadius(r0, k);
        const rad01 = getRadius(r0, kNext);
        const rad10 = getRadius(r1, k);
        const rad11 = getRadius(r1, kNext);

        const x00 = Math.sin(a0) * rad00;
        const z00 = Math.cos(a0) * rad00;
        const x01 = Math.sin(a1) * rad01;
        const z01 = Math.cos(a1) * rad01;
        const x10 = Math.sin(a0) * rad10;
        const z10 = Math.cos(a0) * rad10;
        const x11 = Math.sin(a1) * rad11;
        const z11 = Math.cos(a1) * rad11;

        verts.push(x00, r0.y, z00, x01, r0.y, z01, x11, r1.y, z11);
        uvs.push(u0, r0.v, u1, r0.v, u1, r1.v);

        verts.push(x00, r0.y, z00, x11, r1.y, z11, x10, r1.y, z10);
        uvs.push(u0, r0.v, u1, r1.v, u0, r1.v);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    return geo;
  };
  const umbClosedCapInst = new THREE.InstancedMesh(track(buildFlutedCapGeo()), umbClosedCapMat, umbCount);

  for (let i = 0; i < umbCount; i++) {
    const [ux, uz] = NABAWI_UMBRELLA_COORDS[i];
    const hs = umbHeightShifts[i];

    _dummy.position.set(ux, 0.55, uz);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    umbPlinthInst.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(ux, 0, uz);
    _dummy.updateMatrix();
    umbPlinthBronzeInst.setMatrixAt(i, _dummy.matrix);

    const shaftH = 5.8 + hs;
    _dummy.position.set(ux, 1.1 + shaftH * 0.5, uz);
    _dummy.scale.set(1, shaftH / 5.8, 1);
    _dummy.updateMatrix();
    umbColInst.setMatrixAt(i, _dummy.matrix);

    _dummy.scale.set(1, 1, 1);
    _dummy.position.set(ux, 6.90 + hs, uz);
    _dummy.updateMatrix();
    umbColCapNeckGoldInst.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(ux, 4.95, uz);
    _dummy.rotation.set(0, 0, 0);
    _dummy.updateMatrix();
    umbFanShellInst.setMatrixAt(i * 2, _dummy.matrix);
    umbFanInnerInst.setMatrixAt(i * 2, _dummy.matrix);
    _dummy.rotation.set(0, Math.PI, 0);
    _dummy.updateMatrix();
    umbFanShellInst.setMatrixAt(i * 2 + 1, _dummy.matrix);
    umbFanInnerInst.setMatrixAt(i * 2 + 1, _dummy.matrix);

    _dummy.rotation.set(0, 0, 0);
    _dummy.position.set(ux, 4.75, uz);
    _dummy.updateMatrix();
    umbUplightWhiteInst.setMatrixAt(i, _dummy.matrix);
    umbUplightGoldInst.setMatrixAt(i, _dummy.matrix);
    umbUplightLensInst.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(ux, 7.59 + hs, uz);
    _dummy.updateMatrix();
    umbCapitalInst.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(ux, 8.67 + hs, uz);
    _dummy.updateMatrix();
    umbGreyCollarInst.setMatrixAt(i, _dummy.matrix);

    _dummy.position.set(ux, 9.8 + hs, uz);
    _dummy.updateMatrix();
    umbLanternCoreInst.setMatrixAt(i, _dummy.matrix);
    umbLanternGlassInst.setMatrixAt(i, _dummy.matrix);
    umbLanternGoldInst.setMatrixAt(i, _dummy.matrix);

    circleCols.push({ x: ux, z: uz, r: 1.45 });
  }
  [
    umbPlinthInst,
    umbPlinthBronzeInst,
    umbColInst,
    umbColCapNeckGoldInst,
    umbFanShellInst,
    umbFanInnerInst,
    umbUplightWhiteInst,
    umbUplightGoldInst,
    umbUplightLensInst,
    umbCapitalInst,
    umbGreyCollarInst,
    umbLanternCoreInst,
    umbLanternGlassInst,
    umbLanternGoldInst,
  ].forEach((im) => {
    im.instanceMatrix.needsUpdate = true;
    im.computeBoundingSphere();
    root.add(im);
  });

  [
    umbCanopyInst,
    umbCanopyUnderInst,
    umbCardArmInst,
    umbDiagArmInst,
    umbStrutInst,
    umbShoulderJointInst,
    umbInnerPeakInst,
    umbInnerPeakUnderInst,
    umbSpireInst,
    umbClosedCapInst,
  ].forEach((im) => {
    im.frustumCulled = false;
    root.add(im);
  });
  occluderMeshes.push(umbColInst, umbPlinthInst);

  const updateCanopyVertices = (
    u: number,
    diagTipR: number,
    diagTipY: number,
    cardTipR: number,
    cardTipY: number
  ) => {
    const posAttr = canopyGeo.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const vSplit = 0.46;
    const oneMinusU = 1 - u;
    const midSinU = Math.sin(u * Math.PI);
    const rSplitCurve = Math.pow(u, 0.88);
    const ySplitCurve = Math.pow(u, 0.68);
    const rTulipPow = THREE.MathUtils.lerp(1.0, 0.88, u);
    const yTulipPow = THREE.MathUtils.lerp(1.0, 0.68, u);
    const yWingPow = THREE.MathUtils.lerp(0.95, 0.62, u);
    const pleatPow = Math.pow(oneMinusU, 0.85);

    for (let b = 0; b < CANOPY_BAYS; b++) {
      const bayOffset = b * CANOPY_COLS * CANOPY_ROWS;
      for (let ia = 0; ia <= CANOPY_ANG_SEGS; ia++) {
        const slot = b * CANOPY_COLS + ia;
        const sinT = baySinArr[slot];
        const cosT = bayCosArr[slot];
        const wCard = bayWCardArr[slot];
        const midBay = bayMidArr[slot];
        const fluteAmp = bayFluteArr[slot];
        const rEdgeOpen = bayEdgeOpenArr[slot];
        const edgeRatio = bayEdgeRatioArr[slot];

        const rSplitOpen = 0.52 + (rEdgeOpen - 0.52) * vSplit;
        const ySplitOpen = 3.22 * Math.pow(vSplit, 0.64) + fluteAmp * Math.sin(vSplit * Math.PI);
        const rSplitClosed = 0.58 - 0.16 * midBay;
        const ySplitClosed = 6.95 - 0.25 * midBay;

        const rSplit = THREE.MathUtils.lerp(rSplitClosed, rSplitOpen, rSplitCurve);
        const ySplit = THREE.MathUtils.lerp(ySplitClosed, ySplitOpen, ySplitCurve);

        const rArmInterp = THREE.MathUtils.lerp(diagTipR, cardTipR, wCard);
        const yArmInterp = THREE.MathUtils.lerp(diagTipY, cardTipY, wCard);
        const rOuter = Math.max(
          0.42,
          rArmInterp * THREE.MathUtils.lerp(1.0, edgeRatio, u) * (1 - 0.38 * pleatPow * midBay) -
            0.22 * oneMinusU
        );
        const yOuter =
          u > 0.995
            ? 3.22
            : Math.max(0.24, yArmInterp - 0.08 - 0.36 * midSinU * midBay + 0.14 * oneMinusU);

        for (let ir = 0; ir <= CANOPY_RAD_SEGS; ir++) {
          const v = ir / CANOPY_RAD_SEGS;
          let r: number;
          let y: number;

          if (v <= vSplit) {
            const f = v / vSplit;
            const sinF = Math.sin(f * Math.PI);
            r =
              THREE.MathUtils.lerp(0.52, rSplit, Math.pow(f, rTulipPow)) -
              0.11 * oneMinusU * midBay * sinF;
            y = THREE.MathUtils.lerp(0.02, ySplit, Math.pow(f, yTulipPow));
          } else {
            const g = (v - vSplit) / (1 - vSplit);
            const sinG = Math.sin(g * Math.PI);
            r =
              THREE.MathUtils.lerp(rSplit, rOuter, g) -
              0.18 * midSinU * midBay * sinG;
            y =
              THREE.MathUtils.lerp(ySplit, yOuter, Math.pow(g, yWingPow)) -
              0.26 * midSinU * sinG +
              fluteAmp * u * Math.sin(v * Math.PI);
          }

          const vIdx = (bayOffset + ir * CANOPY_COLS + ia) * 3;
          arr[vIdx] = r * sinT;
          arr[vIdx + 1] = y;
          arr[vIdx + 2] = r * cosT;
        }
      }
    }

    posAttr.needsUpdate = true;
    canopyGeo.computeVertexNormals();
  };

  const applyUmbrellaArticulation = (openFactor: number) => {
    const u = THREE.MathUtils.clamp(openFactor, 0, 1);

    const shoulderY = THREE.MathUtils.lerp(8.30, 3.52, Math.pow(u, 1.48));
    const cardShoulderR = THREE.MathUtils.lerp(0.73, 2.08, Math.pow(u, 0.78));
    const diagShoulderR = THREE.MathUtils.lerp(0.73, 2.18, Math.pow(u, 0.78));

    const armPitch = THREE.MathUtils.lerp(1.555, 0.042, Math.pow(u, 0.85));
    const cosP = Math.cos(armPitch);
    const sinP = Math.sin(armPitch);

    const diagArmLen = THREE.MathUtils.lerp(8.15, 7.89, u);
    const cardArmLen = THREE.MathUtils.lerp(8.15, 5.05, Math.pow(u, 0.85));

    const diagTipR = diagShoulderR + diagArmLen * cosP;
    const diagTipY = shoulderY - diagArmLen * sinP;
    const cardTipR = cardShoulderR + cardArmLen * cosP;
    const cardTipY = shoulderY - cardArmLen * sinP;

    updateCanopyVertices(u, diagTipR, diagTipY, cardTipR, cardTipY);

    const armScaleX = THREE.MathUtils.lerp(1.01, 0.56, THREE.MathUtils.smoothstep(u, 0.0, 0.42));
    const armScaleY = THREE.MathUtils.lerp(1.0, 0.72, u);

    const peakScaleXZ = THREE.MathUtils.lerp(0.17, 1.0, Math.pow(u, 0.78));
    const peakScaleY = THREE.MathUtils.lerp(0.66, 1.0, u);
    const peakOffsetY = shoulderY - 0.08;

    const capScaleXZ = THREE.MathUtils.lerp(1.02, 0.36, Math.pow(u, 0.62));
    const capScaleY = THREE.MathUtils.lerp(1.0, 0.65, u);
    const capOffsetY = shoulderY - 0.06;

    const peakApexY = peakOffsetY + 1.28 * peakScaleY;
    const capApexY = capOffsetY + 0.96 * capScaleY;
    const spireOffsetY = Math.max(peakApexY, capApexY) - 0.06;

    const strutStartR = 0.56;
    const strutStartY = 0.16;
    const cardStrutDz = cardShoulderR - strutStartR;
    const cardStrutDy = shoulderY - 0.05 - strutStartY;
    const cardStrutLen = Math.hypot(cardStrutDz, cardStrutDy);
    const cardStrutPitch = Math.atan2(cardStrutDy, cardStrutDz);

    const diagStrutDz = diagShoulderR - strutStartR;
    const diagStrutDy = shoulderY - 0.05 - strutStartY;
    const diagStrutLen = Math.hypot(diagStrutDz, diagStrutDy);
    const diagStrutPitch = Math.atan2(diagStrutDy, diagStrutDz);

    let armQuadIdx = 0;
    let strutIdx = 0;
    for (let i = 0; i < umbCount; i++) {
      const [ux, uz] = NABAWI_UMBRELLA_COORDS[i];
      const hubY = 11.34 + umbHeightShifts[i];

      _dummy.position.set(ux, hubY, uz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      umbCanopyInst.setMatrixAt(i, _dummy.matrix);
      umbCanopyUnderInst.setMatrixAt(i, _dummy.matrix);

      for (let q = 0; q < 4; q++) {
        const yaw = (q * Math.PI) / 2;
        const cSin = Math.sin(yaw);
        const cCos = Math.cos(yaw);

        _dummy.position.set(ux + cSin * cardShoulderR, hubY + shoulderY, uz + cCos * cardShoulderR);
        _dummy.rotation.set(0, yaw, 0);
        _dummy.rotateX(armPitch);
        _dummy.scale.set(armScaleX, armScaleY, cardArmLen);
        _dummy.updateMatrix();
        umbCardArmInst.setMatrixAt(armQuadIdx, _dummy.matrix);

        const dYaw = yaw + Math.PI / 4;
        const dSin = Math.sin(dYaw);
        const dCos = Math.cos(dYaw);
        _dummy.position.set(ux + dSin * diagShoulderR, hubY + shoulderY, uz + dCos * diagShoulderR);
        _dummy.rotation.set(0, dYaw, 0);
        _dummy.rotateX(armPitch);
        _dummy.scale.set(armScaleX, armScaleY, diagArmLen);
        _dummy.updateMatrix();
        umbDiagArmInst.setMatrixAt(armQuadIdx, _dummy.matrix);

        armQuadIdx++;

        _dummy.position.set(ux + cSin * cardShoulderR, hubY + shoulderY - 0.03, uz + cCos * cardShoulderR);
        _dummy.rotation.set(0, yaw, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        umbShoulderJointInst.setMatrixAt(strutIdx, _dummy.matrix);

        _dummy.position.set(ux + cSin * strutStartR, hubY + strutStartY, uz + cCos * strutStartR);
        _dummy.rotation.set(0, yaw, 0);
        _dummy.rotateX(-cardStrutPitch);
        _dummy.scale.set(1, 1, cardStrutLen);
        _dummy.updateMatrix();
        umbStrutInst.setMatrixAt(strutIdx++, _dummy.matrix);

        _dummy.position.set(ux + dSin * diagShoulderR, hubY + shoulderY - 0.03, uz + dCos * diagShoulderR);
        _dummy.rotation.set(0, dYaw, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        umbShoulderJointInst.setMatrixAt(strutIdx, _dummy.matrix);

        _dummy.position.set(ux + dSin * strutStartR, hubY + strutStartY, uz + dCos * strutStartR);
        _dummy.rotation.set(0, dYaw, 0);
        _dummy.rotateX(-diagStrutPitch);
        _dummy.scale.set(1, 1, diagStrutLen);
        _dummy.updateMatrix();
        umbStrutInst.setMatrixAt(strutIdx++, _dummy.matrix);
      }

      _dummy.position.set(ux, hubY + peakOffsetY, uz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(peakScaleXZ, peakScaleY, peakScaleXZ);
      _dummy.updateMatrix();
      umbInnerPeakInst.setMatrixAt(i, _dummy.matrix);
      umbInnerPeakUnderInst.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(ux, hubY + capOffsetY, uz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(capScaleXZ, capScaleY, capScaleXZ);
      _dummy.updateMatrix();
      umbClosedCapInst.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(ux, hubY + spireOffsetY, uz);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      umbSpireInst.setMatrixAt(i, _dummy.matrix);
    }

    umbCanopyInst.instanceMatrix.needsUpdate = true;
    umbCanopyUnderInst.instanceMatrix.needsUpdate = true;
    umbCardArmInst.instanceMatrix.needsUpdate = true;
    umbDiagArmInst.instanceMatrix.needsUpdate = true;
    umbStrutInst.instanceMatrix.needsUpdate = true;
    umbShoulderJointInst.instanceMatrix.needsUpdate = true;
    umbInnerPeakInst.instanceMatrix.needsUpdate = true;
    umbInnerPeakUnderInst.instanceMatrix.needsUpdate = true;
    umbClosedCapInst.instanceMatrix.needsUpdate = true;
    umbSpireInst.instanceMatrix.needsUpdate = true;
  };

  ctx.applyUmbrellaArticulation = applyUmbrellaArticulation;
  applyUmbrellaArticulation(ctx.umbState.openFactor);
  ctx.umbState.lastApplied = ctx.umbState.openFactor;
}
