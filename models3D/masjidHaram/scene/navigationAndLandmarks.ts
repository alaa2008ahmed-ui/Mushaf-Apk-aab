import * as THREE from 'three';
import {
  buildGateInteriorWaypoints,
  HaramGateInfo,
} from '../masjidHaram3DData';
import { createBarberShopSignTexture } from '../masjidHaram3DTextures';
import { createHeroCharacterRig, HeroCharacterRig } from '../../shared/characters/haramCharacters3D';
import { BARBER_CENTER_X, BARBER_CENTER_Z } from './typesAndPaths';
import type { HaramSceneContext } from './materialsAndContext';
import { buildMakkahLandmarksGroup, disposeObjectGroup } from './makkahLandmarksBuilder';

export function buildNavigationAndLandmarks(ctx: HaramSceneContext): void {
  const {
    root,
    track,
    maxAniso,
    isSoftwareGl: _isSoftwareGl,
    curvePoints: _curvePoints,
    textures: { charTextures },
    mats: {
      stoneMat,
      whiteMarbleMat,
      bronzeMat,
      goldMat,
      chromeMat,
      darkGreenMarbleMat,
      emissiveGoldMat,
      roofMatStandard,
    },
    decals: {
      createFlatGroundRibbon,
      flatChevronGeo,
      flatFloorOrbGeo,
      flatOrbDecalMat,
    },
    objs: { gateHighlightRing },
  } = ctx;

  // =========================================================================
  // 9. DYNAMIC ROUTE PATH GROUP (FLAT FLOOR GUIDANCE RIBBON + CHEVRONS + DISCS)
  // =========================================================================
  const pathGroup = new THREE.Group();
  root.add(pathGroup);
  let activePathMat: THREE.MeshBasicMaterial | null = null;
  let activePathGeo: THREE.BufferGeometry | null = null;
  const pathOrbs: THREE.Mesh[] = ctx.nav.pathOrbs;
  let currentCurve: THREE.CatmullRomCurve3 | null = null;

  const orbGeo = track(new THREE.SphereGeometry(0.18, 10, 10));
  const orbMat = track(new THREE.MeshBasicMaterial({ color: 0xfef08a }));

  const showPathForGate = (
    gate: HaramGateInfo | null,
    customWaypoints?: Array<[number, number, number]> | null
  ) => {
    while (pathGroup.children.length > 0) {
      pathGroup.remove(pathGroup.children[0]);
    }
    pathOrbs.length = 0;
    if (activePathGeo) {
      activePathGeo.dispose();
      activePathGeo = null;
    }
    if (activePathMat) {
      activePathMat.dispose();
      activePathMat = null;
    }
    currentCurve = null;
    ctx.nav.currentCurve = null;

    if (!gate && (!customWaypoints || customWaypoints.length < 2)) {
      gateHighlightRing.visible = false;
      return;
    }

    const getHaramGroundHeightAt = ctx.terrain.getHaramGroundHeightAt;

    if (gate && !customWaypoints) {
      const ringY = getHaramGroundHeightAt(gate.position[0], gate.position[2]) + 0.015;
      gateHighlightRing.position.set(gate.position[0], ringY, gate.position[2]);
      gateHighlightRing.visible = true;
    } else {
      gateHighlightRing.visible = false;
    }

    _curvePoints.length = 0;
    if (customWaypoints && customWaypoints.length >= 2) {
      for (let i = 0; i < customWaypoints.length; i++) {
        const wp = customWaypoints[i];
        _curvePoints.push(
          new THREE.Vector3(wp[0], getHaramGroundHeightAt(wp[0], wp[2]), wp[2])
        );
      }
      currentCurve = new THREE.CatmullRomCurve3(_curvePoints, false, 'catmullrom', 0.22);
    } else if (gate) {
      const gateWaypoints = buildGateInteriorWaypoints(gate);
      for (let i = 0; i < gateWaypoints.length; i++) {
        const wp = gateWaypoints[i];
        _curvePoints.push(
          new THREE.Vector3(wp[0], getHaramGroundHeightAt(wp[0], wp[2]), wp[2])
        );
      }
      currentCurve = new THREE.CatmullRomCurve3(_curvePoints, false, 'catmullrom', 0.22);
    }

    ctx.nav.currentCurve = currentCurve;
    if (!currentCurve) return;

    activePathMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
      side: THREE.DoubleSide,
    });
    const curveLen = currentCurve.getLength();
    const segCount = Math.max(64, Math.min(140, Math.round(curveLen * 1.4)));
    activePathGeo = createFlatGroundRibbon(
      currentCurve,
      segCount,
      0.11,
      (x, z) => getHaramGroundHeightAt(x, z),
      0.011
    );
    const ribbonMesh = new THREE.Mesh(activePathGeo, activePathMat);
    ribbonMesh.renderOrder = 2;
    ribbonMesh.userData.ignoreCameraOcclusion = true;
    pathGroup.add(ribbonMesh);

    const chevronFracs = curveLen > 50 ? [0.16, 0.38, 0.62, 0.84] : [0.22, 0.52, 0.82];
    chevronFracs.forEach((u) => {
      if (!currentCurve || !activePathMat) return;
      const pos = currentCurve.getPointAt(u);
      const tan = currentCurve.getTangentAt(u);
      const gy = getHaramGroundHeightAt(pos.x, pos.z) + 0.014;
      const arrow = new THREE.Mesh(flatChevronGeo, activePathMat);
      arrow.scale.set(1.25, 1, 1.25);
      arrow.position.set(pos.x, gy, pos.z);
      arrow.lookAt(pos.x + tan.x, gy + tan.y, pos.z + tan.z);
      arrow.renderOrder = 2;
      arrow.userData.ignoreCameraOcclusion = true;
      pathGroup.add(arrow);
    });

    for (let i = 0; i < 4; i++) {
      const orb = new THREE.Mesh(flatFloorOrbGeo, flatOrbDecalMat);
      orb.renderOrder = 3;
      orb.userData.ignoreCameraOcclusion = true;
      pathGroup.add(orb);
      pathOrbs.push(orb);
    }
  };

  // =========================================================================
  // 9A. EXTERIOR LANDMARK -> SELECTED GATE NAVIGATION LINE
  // =========================================================================
  const landmarkGatePathGroup = new THREE.Group();
  root.add(landmarkGatePathGroup);
  let landmarkGateCurve: THREE.CatmullRomCurve3 | null = null;
  let landmarkGateGeo: THREE.BufferGeometry | null = null;
  let landmarkGateMat: THREE.MeshStandardMaterial | null = null;
  let landmarkStartRingGeo: THREE.BufferGeometry | null = null;
  let landmarkStartRingMat: THREE.MeshBasicMaterial | null = null;
  const landmarkGateOrbs: THREE.Mesh[] = ctx.nav.landmarkGateOrbs;
  const navArrowGeo = track(new THREE.ConeGeometry(0.2, 0.5, 8));
  navArrowGeo.rotateX(Math.PI / 2);

  const setLandmarkToGatePath = (
    waypoints: Array<[number, number, number]> | null,
    destinationGate?: HaramGateInfo | null
  ) => {
    while (landmarkGatePathGroup.children.length > 0) {
      landmarkGatePathGroup.remove(landmarkGatePathGroup.children[0]);
    }
    landmarkGateOrbs.length = 0;
    if (landmarkGateGeo) {
      landmarkGateGeo.dispose();
      landmarkGateGeo = null;
    }
    if (landmarkGateMat) {
      landmarkGateMat.dispose();
      landmarkGateMat = null;
    }
    if (landmarkStartRingGeo) {
      landmarkStartRingGeo.dispose();
      landmarkStartRingGeo = null;
    }
    if (landmarkStartRingMat) {
      landmarkStartRingMat.dispose();
      landmarkStartRingMat = null;
    }
    landmarkGateCurve = null;
    ctx.nav.landmarkGateCurve = null;

    if (!waypoints || waypoints.length < 2) {
      return;
    }

    const pts = waypoints.map((w) => new THREE.Vector3(w[0], w[1] + 0.14, w[2]));
    landmarkGateCurve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.22);
    ctx.nav.landmarkGateCurve = landmarkGateCurve;

    landmarkGateMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: new THREE.Color(0x10b981),
      emissiveIntensity: 1.05,
      roughness: 0.2,
      metalness: 0.25,
      transparent: true,
      opacity: 0.95,
    });
    const tubeSegs = Math.max(120, Math.min(260, Math.round(landmarkGateCurve.getLength() * 0.85)));
    landmarkGateGeo = new THREE.TubeGeometry(landmarkGateCurve, tubeSegs, 0.12, 8, false);
    const tube = new THREE.Mesh(landmarkGateGeo, landmarkGateMat);
    landmarkGatePathGroup.add(tube);

    const startRing = new THREE.Mesh(
      (landmarkStartRingGeo = new THREE.RingGeometry(1.8, 2.7, 24)),
      (landmarkStartRingMat = new THREE.MeshBasicMaterial({
        color: 0x34d399,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      }))
    );
    startRing.rotation.x = -Math.PI / 2;
    startRing.position.set(pts[0].x, 0.26, pts[0].z);
    landmarkGatePathGroup.add(startRing);

    const arrowCount = Math.max(3, Math.min(9, Math.floor(landmarkGateCurve.getLength() / 32)));
    for (let i = 1; i <= arrowCount; i++) {
      const u = i / (arrowCount + 1);
      const pos = landmarkGateCurve.getPointAt(u);
      const tan = landmarkGateCurve.getTangentAt(u);
      const arrow = new THREE.Mesh(navArrowGeo, landmarkGateMat);
      arrow.position.copy(pos).setY(pos.y + 0.24);
      arrow.lookAt(pos.x + tan.x, pos.y + 0.24, pos.z + tan.z);
      landmarkGatePathGroup.add(arrow);
    }

    for (let i = 0; i < 6; i++) {
      const orb = new THREE.Mesh(orbGeo, orbMat);
      orb.scale.setScalar(0.85);
      landmarkGatePathGroup.add(orb);
      landmarkGateOrbs.push(orb);
    }

    if (destinationGate) {
      gateHighlightRing.position.set(destinationGate.position[0], 0.25, destinationGate.position[2]);
      gateHighlightRing.visible = true;
    }
  };

  const sampleLandmarkToGatePoint = (t: number, out: THREE.Vector3): boolean => {
    if (!landmarkGateCurve) return false;
    landmarkGateCurve.getPointAt(THREE.MathUtils.clamp(t, 0, 1), out);
    return true;
  };

  const getLandmarkToGateLength = (): number => {
    return landmarkGateCurve ? landmarkGateCurve.getLength() : 0;
  };

  // =========================================================================
  // 9B. EXTERIOR LANDMARKS GROUP (8 ICONIC MAKKAH LANDMARKS + BARBER SHOP)
  // =========================================================================
  const landmarksGroup = new THREE.Group();
  root.add(landmarksGroup);

  // Dispose any pre-existing surrounding landmarks group cleanly before rebuilding
  if (ctx.objs.makkahLandmarksGroup) {
    disposeObjectGroup(ctx.objs.makkahLandmarksGroup);
    root.remove(ctx.objs.makkahLandmarksGroup);
  }
  const builtLandmarks = buildMakkahLandmarksGroup(ctx);
  root.add(builtLandmarks.makkahLandmarksGroup);
  track({ dispose: builtLandmarks.dispose });
  ctx.objs.makkahLandmarksGroup = builtLandmarks.makkahLandmarksGroup;
  ctx.objs.landmarkLabelsGroup = builtLandmarks.landmarkLabelsGroup;
  ctx.objs.landmarkLabelSprites = builtLandmarks.labelSprites;
  ctx.objs.disposeMakkahLandmarks = builtLandmarks.dispose;


  // -------------------------------------------------------------------------
  // 10B. EXTERIOR PILGRIMS' BARBER SHOP (محل حلاقة المعتمرين - الحلق والتقصير)
  // -------------------------------------------------------------------------
  const barberShopGroup = new THREE.Group();
  barberShopGroup.position.set(BARBER_CENTER_X, 0, BARBER_CENTER_Z);
  landmarksGroup.add(barberShopGroup);

  const barberWallGroup = new THREE.Group();
  const barberOverheadGroup = new THREE.Group();
  barberShopGroup.add(barberWallGroup, barberOverheadGroup);

  const barberSignTex = track(createBarberShopSignTexture(maxAniso));
  const barberSignMat = track(
    new THREE.MeshStandardMaterial({
      map: barberSignTex,
      emissive: new THREE.Color(0x0b4433),
      emissiveMap: barberSignTex,
      emissiveIntensity: 0.55,
      roughness: 0.28,
      metalness: 0.12,
    })
  );
  const barberGlassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xcbeafe,
      roughness: 0.08,
      metalness: 0.22,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const barberMirrorMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.05,
      metalness: 0.94,
    })
  );
  const barberChairMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f3d2e,
      roughness: 0.42,
      metalness: 0.14,
    })
  );
  const barberWoodMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x6b4a32,
      roughness: 0.56,
      metalness: 0.06,
    })
  );
  const barberLedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: new THREE.Color(0xfef3c7),
      emissiveIntensity: 1.25,
      roughness: 0.15,
    })
  );
  const barberRedMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: new THREE.Color(0x059669),
      emissiveIntensity: 0.65,
      roughness: 0.25,
    })
  );

  const barberFloor = new THREE.Mesh(
    track(new THREE.BoxGeometry(10.8, 0.06, 7.8)),
    whiteMarbleMat
  );
  barberFloor.position.set(0, 0.03, 0);
  barberFloor.userData.ignoreCameraOcclusion = true;
  const barberMat = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.2, 0.025, 1.5)),
    darkGreenMarbleMat
  );
  barberMat.position.set(0, 0.065, 3.6);
  barberMat.userData.ignoreCameraOcclusion = true;
  barberShopGroup.add(barberFloor, barberMat);

  const bBackWall = new THREE.Mesh(track(new THREE.BoxGeometry(11.0, 4.6, 0.45)), stoneMat);
  bBackWall.position.set(0, 2.3, -3.9);
  const bSideWallL = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 4.6, 8.2)), stoneMat);
  bSideWallL.position.set(-5.35, 2.3, 0);
  const bSideWallR = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 4.6, 8.2)), stoneMat);
  bSideWallR.position.set(5.35, 2.3, 0);

  [-3.65, 3.65].forEach((fx) => {
    const kneeWall = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.95, 0.36)), stoneMat);
    kneeWall.position.set(fx, 0.475, 3.92);
    const outerPilaster = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.62, 4.6, 0.56)),
      whiteMarbleMat
    );
    outerPilaster.position.set(fx < 0 ? -5.25 : 5.25, 2.3, 3.95);
    const doorJamb = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.42, 3.55, 0.52)),
      whiteMarbleMat
    );
    doorJamb.position.set(fx < 0 ? -1.96 : 1.96, 1.775, 3.95);

    const glassPane = new THREE.Mesh(track(new THREE.BoxGeometry(2.9, 2.55, 0.08)), barberGlassMat);
    glassPane.position.set(fx, 2.22, 3.92);
    glassPane.userData.ignoreCameraOcclusion = true;

    const glassTopFrame = new THREE.Mesh(track(new THREE.BoxGeometry(3.3, 0.14, 0.24)), bronzeMat);
    glassTopFrame.position.set(fx, 3.52, 3.92);

    barberWallGroup.add(kneeWall, outerPilaster, doorJamb, glassTopFrame);
    barberShopGroup.add(glassPane);
  });

  const bFascia = new THREE.Mesh(track(new THREE.BoxGeometry(11.1, 1.28, 0.52)), stoneMat);
  bFascia.position.set(0, 4.18, 3.95);
  const bCornice = new THREE.Mesh(track(new THREE.BoxGeometry(11.4, 0.24, 8.55)), goldMat);
  bCornice.position.set(0, 4.74, 0);
  const bSignBoard = new THREE.Mesh(track(new THREE.BoxGeometry(7.6, 1.22, 0.16)), barberSignMat);
  bSignBoard.position.set(0, 4.14, 4.24);
  const bSignFrame = new THREE.Mesh(track(new THREE.BoxGeometry(7.82, 1.38, 0.1)), goldMat);
  bSignFrame.position.set(0, 4.14, 4.18);

  [-1.72, 1.72].forEach((dx) => {
    const doorLeaf = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 3.15, 0.95)), barberGlassMat);
    doorLeaf.position.set(dx, 1.62, 3.48);
    doorLeaf.userData.ignoreCameraOcclusion = true;
    const doorEdge = new THREE.Mesh(track(new THREE.BoxGeometry(0.12, 3.15, 0.1)), goldMat);
    doorEdge.position.set(dx, 1.62, 3.02);
    barberShopGroup.add(doorLeaf, doorEdge);
  });

  [-2.22, 2.22].forEach((px) => {
    const poleMount = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.12, 0.14, 0.18, 12)),
      goldMat
    );
    poleMount.position.set(px, 1.25, 4.26);
    const poleCore = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.1, 0.1, 0.86, 12)),
      barberLedMat
    );
    poleCore.position.set(px, 1.75, 4.26);
    const poleBand1 = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 12)),
      barberRedMat
    );
    poleBand1.position.set(px, 1.56, 4.26);
    const poleBand2 = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 12)),
      barberRedMat
    );
    poleBand2.position.set(px, 1.94, 4.26);
    const poleCap = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.12, 0.14, 0.18, 12)),
      goldMat
    );
    poleCap.position.set(px, 2.25, 4.26);
    barberWallGroup.add(poleMount, poleCore, poleBand1, poleBand2, poleCap);
  });

  barberWallGroup.add(bBackWall, bSideWallL, bSideWallR, bFascia, bCornice, bSignBoard, bSignFrame);

  const bRoofSlab = new THREE.Mesh(track(new THREE.BoxGeometry(11.3, 0.36, 8.45)), roofMatStandard);
  bRoofSlab.position.set(0, 4.92, 0);
  const bParapet = new THREE.Mesh(track(new THREE.BoxGeometry(11.1, 0.65, 8.25)), stoneMat);
  bParapet.position.set(0, 5.38, 0);
  const bCeilPanel = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 0.08, 4.8)), barberLedMat);
  bCeilPanel.position.set(0, 4.7, -0.3);
  barberOverheadGroup.add(bRoofSlab, bParapet, bCeilPanel);

  const bWoodPanel = new THREE.Mesh(track(new THREE.BoxGeometry(9.8, 3.2, 0.14)), barberWoodMat);
  bWoodPanel.position.set(0, 1.66, -3.62);
  const bCounter = new THREE.Mesh(track(new THREE.BoxGeometry(3.2, 0.96, 0.72)), whiteMarbleMat);
  bCounter.position.set(0, 0.52, -3.15);
  const bCounterTop = new THREE.Mesh(track(new THREE.BoxGeometry(3.3, 0.08, 0.8)), darkGreenMarbleMat);
  bCounterTop.position.set(0, 1.02, -3.15);
  barberShopGroup.add(bWoodPanel, bCounter, bCounterTop);

  const addBarberStation = (sx: number, sz: number, rotY: number) => {
    const st = new THREE.Group();
    st.position.set(sx, 0.06, sz);
    st.rotation.y = rotY;

    const mHalo = new THREE.Mesh(track(new THREE.BoxGeometry(1.56, 1.88, 0.08)), barberLedMat);
    mHalo.position.set(0, 1.82, -1.05);
    const mGlass = new THREE.Mesh(track(new THREE.BoxGeometry(1.36, 1.66, 0.1)), barberMirrorMat);
    mGlass.position.set(0, 1.82, -1.03);
    const shelf = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.09, 0.42)), barberWoodMat);
    shelf.position.set(0, 0.86, -0.84);

    const cBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.38, 0.42, 0.08, 16)), chromeMat);
    cBase.position.set(0, 0.04, 0);
    const cStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.1, 0.42, 12)), chromeMat);
    cStem.position.set(0, 0.28, 0);
    const cSeat = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.16, 0.64)), barberChairMat);
    cSeat.position.set(0, 0.54, 0.04);
    const cBack = new THREE.Mesh(track(new THREE.BoxGeometry(0.64, 0.72, 0.15)), barberChairMat);
    cBack.position.set(0, 0.92, -0.24);
    const cHeadrest = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.2, 0.12)), barberChairMat);
    cHeadrest.position.set(0, 1.38, -0.26);
    const cFoot = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.06, 0.28)), chromeMat);
    cFoot.position.set(0, 0.18, 0.48);

    st.add(mHalo, mGlass, shelf, cBase, cStem, cSeat, cBack, cHeadrest, cFoot);
    barberShopGroup.add(st);
  };
  addBarberStation(-3.9, -0.3, Math.PI / 2);
  addBarberStation(3.9, -0.3, -Math.PI / 2);
  addBarberStation(-3.2, -2.55, 0);

  const barberSpecs = [
    { bx: -2.65, bz: -1.15, yaw: 0.65, skinHex: 0xc68e6b, hairHex: 0x1b1512, shirtHex: 0xf8fafc, pantsHex: 0x1e293b, apronHex: 0x0f5132, facialHair: 'light_beard' as const },
    { bx: 2.65, bz: -1.15, yaw: -0.65, skinHex: 0xd8a378, hairHex: 0x241a14, shirtHex: 0xf1f5f9, pantsHex: 0x1e293b, apronHex: 0x0f5132, facialHair: 'mustache' as const },
  ];
  const barberRigs: Array<{ rig: HeroCharacterRig; phaseOffset: number }> = ctx.objs.barberRigs;
  barberSpecs.forEach((b, bIdx) => {
    const bRig = createHeroCharacterRig(track, charTextures, emissiveGoldMat, {
      showIndicators: false,
      skinHex: b.skinHex,
      hairHex: b.hairHex,
      shirtHex: b.shirtHex,
      pantsHex: b.pantsHex,
      shoeHex: 0x111827,
      apronHex: b.apronHex,
      showApron: true,
      shadowGeo: ctx.crowd.geos.cShadowGeo,
      shadowMat: ctx.mats.contactShadowMat,
    });
    bRig.setAppearance('man', false, false, true, {
      barefoot: false,
      maleOutfit: 'shirt_trousers',
      maleHeadgear: 'none',
      facialHair: b.facialHair,
      showApron: true,
    });
    bRig.root.visible = true;
    bRig.root.position.set(b.bx, 0.06, b.bz);
    bRig.root.rotation.y = b.yaw;
    barberShopGroup.add(bRig.root);
    barberRigs.push({ rig: bRig, phaseOffset: bIdx * 1.8 });
  });

  const barberInteriorLight = new THREE.PointLight(0xfff1d6, 2.8, 22, 1.25);
  barberInteriorLight.position.set(BARBER_CENTER_X, 3.9, BARBER_CENTER_Z - 0.5);
  root.add(barberInteriorLight);
  ctx.lighting.nightGlowLights.push(barberInteriorLight);

  ctx.objs.landmarksGroup = landmarksGroup;
  ctx.objs.barberShopGroup = barberShopGroup;
  ctx.objs.barberWallGroup = barberWallGroup;
  ctx.objs.barberOverheadGroup = barberOverheadGroup;
  ctx.objs.barberInteriorLight = barberInteriorLight;

  ctx.nav.pathGroup = pathGroup;
  ctx.nav.showPathForGate = showPathForGate;
  ctx.nav.setLandmarkToGatePath = setLandmarkToGatePath;
  ctx.nav.sampleLandmarkToGatePoint = sampleLandmarkToGatePoint;
  ctx.nav.getLandmarkToGateLength = getLandmarkToGateLength;
}
