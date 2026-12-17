import * as THREE from 'three';
import { RAWDAH_PILLARS } from '../masjidNabawi3DData';
import {
  createHujrahCurtainTexture,
  createHujrahGrilleTexture,
  createMihrabMarbleMosaicTexture,
  createMinbarMarblePanelTexture,
  createMuwajahahPanelTexture,
  createRawdahMedallionTexture,
  createRawdahOrnateArchTexture,
  createRawdahOrnateSpandrelTexture,
} from '../masjidNabawi3DTextures';
import type { NabawiSceneContext } from './typesAndContext';

export function buildRawdahAndHujrah(ctx: NabawiSceneContext): void {
  const {
    root,
    track,
    maxAniso,
    D,
    wallAabbs,
    circleCols,
    occluderMeshes,
    rawdahCompanionCols,
    buildHistoricOctPlinthGeo,
    buildGoldCapitalGeo,
    getSharedGreyImpostGeo,
    mats: {
      goldMat,
      nightGoldGlowMat,
      interiorMarbleMat,
      darkWoodMat,
      rawdahDadoMat,
      rawdahShaftMat,
      rawdahNeckCollarMat,
      rawdahCapMat,
      oldHaramImpostMat,
    },
  } = ctx;

  // =========================================================================
  // STAGE 4: SACRED INTERIOR LANDMARKS
  // (AL-HUJRAH AL-NABAWIYYAH, AL-MUWAJAHAH 3 APERTURES, RAWDAH, MINBAR, MIHRAB, PILLARS)
  // =========================================================================
  // 1. Al-Hujrah al-Nabawiyyah (المقصورة الشريفة) at [36, 0.3, 44]
  const hX = D.hujrahCenterX;
  const hZ = D.hujrahCenterZ;
  const hW = D.hujrahHalfW * 2;
  const hD = D.hujrahHalfD * 2;
  const hH = D.hujrahHeight;

  const hujrahGroup = new THREE.Group();
  hujrahGroup.position.set(hX, D.floorY, hZ);

  // Inner veiled dark-emerald patterned silk curtain chamber behind grillework
  const hujrahCurtainTex = track(createHujrahCurtainTexture(maxAniso));
  const hujrahCurtainMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: hujrahCurtainTex,
      roughness: 0.64,
      metalness: 0.08,
      emissive: 0x052412,
      emissiveIntensity: 0.14,
    })
  );
  const innerKiswahCore = new THREE.Mesh(
    track(new THREE.BoxGeometry(hW - 1.6, hH - 0.8, hD - 1.6)),
    hujrahCurtainMat
  );
  innerKiswahCore.position.y = (hH - 0.8) * 0.5;
  hujrahGroup.add(innerKiswahCore);

  // Outer brass & green lattice grille walls (West, North, East)
  const grilleTex = track(createHujrahGrilleTexture());
  const grilleMat = track(
    new THREE.MeshStandardMaterial({
      map: grilleTex,
      roughness: 0.34,
      metalness: 0.52,
      emissive: 0x082214,
      emissiveIntensity: 0.16,
    })
  );

  const northGrille = new THREE.Mesh(track(new THREE.BoxGeometry(hW, hH, 0.45)), grilleMat);
  northGrille.position.set(0, hH * 0.5, -D.hujrahHalfD);
  const westGrille = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, hH, hD)), grilleMat);
  westGrille.position.set(-D.hujrahHalfW, hH * 0.5, 0);
  const eastGrille = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, hH, hD)), grilleMat);
  eastGrille.position.set(D.hujrahHalfW, hH * 0.5, 0);

  // South Wall: Al-Muwajahah al-Sharifah with 3 Gilded Circular Apertures (facing South +Z)
  const muwajahahTex = track(createMuwajahahPanelTexture());
  const muwajahahMat = track(
    new THREE.MeshStandardMaterial({
      map: muwajahahTex,
      roughness: 0.32,
      metalness: 0.48,
      emissive: 0x0b2b18,
      emissiveIntensity: 0.2,
    })
  );
  const southMuwajahah = new THREE.Mesh(track(new THREE.BoxGeometry(hW, hH, 0.48)), muwajahahMat);
  southMuwajahah.position.set(0, hH * 0.5, D.hujrahHalfD);

  // Sculpted 3D Golden Aperture Rings backed by ornate dark emerald patterned curtain & delicate brass filigree
  // 1st aperture (Prophet ﷺ) is 20%+ larger and protrudes further for clear prominence
  const apertureSpecs = [
    { localX: -3.7, r: 0.96, tube: 0.17, zOff: 0.34, isPrimary: true }, // Prophet Muhammad ﷺ (West / Left)
    { localX: 0.3, r: 0.72, tube: 0.12, zOff: 0.25, isPrimary: false }, // Abu Bakr al-Siddiq RA (Center)
    { localX: 4.0, r: 0.72, tube: 0.12, zOff: 0.25, isPrimary: false }, // Umar ibn al-Khattab RA (East / Right)
  ];
  apertureSpecs.forEach((ap) => {
    const ring = new THREE.Mesh(
      track(new THREE.TorusGeometry(ap.r, ap.tube, 14, 32)),
      nightGoldGlowMat
    );
    ring.position.set(ap.localX, 3.2, D.hujrahHalfD + ap.zOff);
    hujrahGroup.add(ring);

    if (ap.isPrimary) {
      const outerHalo = new THREE.Mesh(
        track(new THREE.TorusGeometry(ap.r + 0.14, 0.05, 10, 32)),
        goldMat
      );
      outerHalo.position.set(ap.localX, 3.2, D.hujrahHalfD + ap.zOff - 0.04);
      hujrahGroup.add(outerHalo);
    }

    const curtainBacking = new THREE.Mesh(
      track(new THREE.CircleGeometry(ap.r - 0.06, 28)),
      hujrahCurtainMat
    );
    curtainBacking.position.set(ap.localX, 3.2, D.hujrahHalfD + ap.zOff - 0.01);
    hujrahGroup.add(curtainBacking);

    // Delicate 3D gilded-brass grille bars across the aperture opening
    for (const rotZ of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
      const bar = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.022, 0.022, (ap.r - 0.06) * 1.95, 8)),
        goldMat
      );
      bar.rotation.z = rotZ;
      bar.position.set(ap.localX, 3.2, D.hujrahHalfD + ap.zOff + 0.02);
      hujrahGroup.add(bar);
    }
    const innerRing = new THREE.Mesh(
      track(new THREE.TorusGeometry(ap.r * 0.54, 0.028, 8, 24)),
      goldMat
    );
    innerRing.position.set(ap.localX, 3.2, D.hujrahHalfD + ap.zOff + 0.02);
    hujrahGroup.add(innerRing);
  });

  // Ornate Golden Cornice & Extended Corner Columns on Hujrah connecting seamlessly to upper beam & ceiling/arches
  const corniceTop = new THREE.Mesh(
    track(new THREE.BoxGeometry(hW + 0.6, 0.75, hD + 0.6)),
    goldMat
  );
  corniceTop.position.set(0, hH + 0.25, 0);

  const cornerPostTopLocalY = D.roofHeight - D.floorY - 0.12;
  const cornerPostHeight = cornerPostTopLocalY + 0.15;
  [-D.hujrahHalfW, D.hujrahHalfW].forEach((cx) => {
    [-D.hujrahHalfD, D.hujrahHalfD].forEach((cz) => {
      const post = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.42, 0.48, cornerPostHeight, 12)),
        goldMat
      );
      post.position.set(cx, cornerPostHeight * 0.5 - 0.15, cz);
      hujrahGroup.add(post);

      const postCollar = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.54, 0.46, 0.26, 12)),
        goldMat
      );
      postCollar.position.set(cx, hH - 0.12, cz);
      hujrahGroup.add(postCollar);
    });
  });

  const collisionProxyMat = track(new THREE.MeshBasicMaterial({ visible: false }));

  const hujrahCollisionProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(hW + 0.56, hH + 0.9, hD + 0.56)),
    collisionProxyMat
  );
  hujrahCollisionProxy.position.set(0, (hH + 0.9) * 0.5, 0);
  hujrahGroup.add(hujrahCollisionProxy);

  hujrahGroup.add(northGrille, westGrille, eastGrille, southMuwajahah, corniceTop);
  root.add(hujrahGroup);
  occluderMeshes.push(
    hujrahCollisionProxy,
    southMuwajahah,
    westGrille,
    eastGrille,
    northGrille,
    innerKiswahCore,
    corniceTop
  );
  // >= 0.60m+ safety barrier in front of the brass grille, apertures, and engaged Muwajahah column
  wallAabbs.push({
    minX: hX - D.hujrahHalfW - 1.02,
    maxX: hX + D.hujrahHalfW + 1.02,
    minZ: hZ - D.hujrahHalfD - 1.02,
    maxZ: hZ + D.hujrahHalfD + 1.02,
  });

  // Shared Carved White Marble Relief & Mosaic Niche Materials
  const mihrabMosaicTex = track(createMihrabMarbleMosaicTexture(maxAniso));
  const mihrabMosaicMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: mihrabMosaicTex,
      roughness: 0.26,
      metalness: 0.24,
      emissive: 0x2b1d07,
      emissiveIntensity: 0.10,
      side: THREE.DoubleSide,
    })
  );
  const minbarMarbleTex = track(createMinbarMarblePanelTexture(maxAniso));
  const minbarMarbleMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: minbarMarbleTex,
      roughness: 0.26,
      metalness: 0.08,
    })
  );

  // 2. Al-Mihrab al-Nabawi (المحراب النبوي) centered flush in the Southern Qiblah Wall at [19.6, D.floorY, 59.75]
  const mihrabGroup = new THREE.Group();
  mihrabGroup.position.set(19.6, D.floorY, 59.75);
  // Outer carved white & veined marble surround anchored cleanly to inner Qiblah wall (world z = 60.36 -> local z = +0.61)
  const mihrabFrameLeft = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.92, 6.4, 1.22)),
    interiorMarbleMat
  );
  mihrabFrameLeft.position.set(-1.56, 3.2, 0.0);
  const mihrabFrameRight = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.92, 6.4, 1.22)),
    interiorMarbleMat
  );
  mihrabFrameRight.position.set(1.56, 3.2, 0.0);
  const mihrabUpperSpandrelShape = new THREE.Shape();
  mihrabUpperSpandrelShape.moveTo(-2.03, 4.745);
  mihrabUpperSpandrelShape.lineTo(-1.10, 4.745);
  mihrabUpperSpandrelShape.lineTo(-1.10, 4.30);
  mihrabUpperSpandrelShape.lineTo(-1.05, 4.30);
  mihrabUpperSpandrelShape.absarc(0, 4.30, 1.05, Math.PI, 0, true);
  mihrabUpperSpandrelShape.lineTo(1.10, 4.30);
  mihrabUpperSpandrelShape.lineTo(1.10, 4.745);
  mihrabUpperSpandrelShape.lineTo(2.03, 4.745);
  mihrabUpperSpandrelShape.lineTo(2.03, 6.695);
  mihrabUpperSpandrelShape.lineTo(-2.03, 6.695);
  mihrabUpperSpandrelShape.closePath();
  const mihrabUpperPanelGeo = track(
    new THREE.ExtrudeGeometry(mihrabUpperSpandrelShape, {
      depth: 1.24,
      bevelEnabled: false,
      curveSegments: 28,
    })
  );
  mihrabUpperPanelGeo.translate(0, 0, -0.62);
  {
    const uvAttr = mihrabUpperPanelGeo.getAttribute('uv');
    const posAttr = mihrabUpperPanelGeo.getAttribute('position');
    const normAttr = mihrabUpperPanelGeo.getAttribute('normal');
    if (uvAttr && posAttr && normAttr) {
      for (let i = 0; i < uvAttr.count; i++) {
        const nx = Math.abs(normAttr.getX(i));
        const nz = Math.abs(normAttr.getZ(i));
        const px = posAttr.getX(i);
        const py = posAttr.getY(i);
        const pz = posAttr.getZ(i);
        if (nz >= 0.5) {
          uvAttr.setXY(i, (px + 2.03) / 4.06, (py - 4.30) / 2.395);
        } else if (nx >= 0.5) {
          uvAttr.setXY(i, (pz + 0.62) / 1.24, (py - 4.30) / 2.395);
        } else {
          uvAttr.setXY(i, (px + 2.03) / 4.06, (pz + 0.62) / 1.24);
        }
      }
      uvAttr.needsUpdate = true;
    }
  }
  const mihrabUpperPanel = new THREE.Mesh(mihrabUpperPanelGeo, minbarMarbleMat);
  mihrabUpperPanel.position.set(0, 0, 0);
  const mihrabCrownCornice = new THREE.Mesh(
    track(new THREE.BoxGeometry(4.32, 0.34, 1.38)),
    goldMat
  );
  mihrabCrownCornice.position.set(0, 6.78, -0.02);
  // Solid marble backing strictly behind the 1.04m deep concave niche & semi-dome (apex at local z = +0.48)
  const mihrabBackSlab = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.4, 5.5, 0.10)),
    interiorMarbleMat
  );
  mihrabBackSlab.position.set(0, 2.75, 0.56);
  // Deep concave marble-and-gold mosaic prayer niche opening North (-Z) toward Rawdah (z = -0.56 .. +0.48)
  const mihrabConcaveNiche = new THREE.Mesh(
    track(new THREE.CylinderGeometry(1.04, 1.04, 4.30, 32, 1, true, -Math.PI * 0.5, Math.PI)),
    mihrabMosaicMat
  );
  mihrabConcaveNiche.position.set(0, 2.15, -0.56);
  // Sculpted mosaic half-dome hood aligned symmetrically inside niche (phi 0..PI spans x∈[-1.04,+1.04], z∈[0,+1.04])
  const mihrabHood = new THREE.Mesh(
    track(new THREE.SphereGeometry(1.04, 32, 18, 0, Math.PI, 0, Math.PI * 0.5)),
    mihrabMosaicMat
  );
  mihrabHood.position.set(0, 4.30, -0.56);
  // Flanking inlaid marble & gold colonnettes framing niche mouth
  for (const sx of [-1.08, 1.08]) {
    const colBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.26, 0.32, 14)), goldMat);
    colBase.position.set(sx, 0.16, -0.58);
    const colShaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.20, 3.85, 16)), mihrabMosaicMat);
    colShaft.position.set(sx, 2.24, -0.58);
    const colCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.27, 0.19, 0.36, 14)), goldMat);
    colCap.position.set(sx, 4.30, -0.58);
    mihrabGroup.add(colBase, colShaft, colCap);
  }
  // Ornate front gilded arch molding & calligraphic medallion above hood
  const mihrabFrontArch = new THREE.Mesh(
    track(new THREE.TorusGeometry(1.10, 0.13, 10, 28, Math.PI)),
    goldMat
  );
  mihrabFrontArch.position.set(0, 4.30, -0.60);
  const mihrabCrestDisc = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.46, 0.46, 0.10, 20)),
    nightGoldGlowMat
  );
  mihrabCrestDisc.rotation.x = Math.PI / 2;
  mihrabCrestDisc.position.set(0, 6.02, -0.68);
  const mihrabCollisionProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(4.32, 7.0, 1.38)),
    collisionProxyMat
  );
  mihrabCollisionProxy.position.set(0, 3.5, 0.0);
  mihrabGroup.add(
    mihrabFrameLeft,
    mihrabFrameRight,
    mihrabUpperPanel,
    mihrabCrownCornice,
    mihrabBackSlab,
    mihrabConcaveNiche,
    mihrabHood,
    mihrabFrontArch,
    mihrabCrestDisc,
    mihrabCollisionProxy
  );
  root.add(mihrabGroup);
  occluderMeshes.push(mihrabCollisionProxy, mihrabFrameLeft, mihrabFrameRight, mihrabUpperPanel, mihrabBackSlab);
  wallAabbs.push({ minX: 17.35, maxX: 21.85, minZ: 58.95, maxZ: 60.5 });

  // 3. Al-Minbar al-Sharif (المنبر الشريف) flush against Southern Qiblah Wall directly right of Al-Mihrab al-Nabawi [16.0, D.floorY, 58.70]
  const minbarGroup = new THREE.Group();
  // +0.065m lift so Minbar white marble plinth rests cleanly above Rawdah green carpet (+0.062m)
  minbarGroup.position.set(16.0, D.floorY + 0.065, 58.70);
  // Sculpted white marble base apron & stepped carved marble cheek walls (3.30m deep -> flush with Qiblah wall z=60.36, leaving front prayer row unobstructed)
  const minbarFloorPlinth = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.18, 0.20, 3.30)),
    interiorMarbleMat
  );
  minbarFloorPlinth.position.set(0, 0.10, 0);
  const minbarLeftCheek = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.20, 1.48, 3.16)),
    minbarMarbleMat
  );
  minbarLeftCheek.position.set(-0.94, 0.84, 0);
  const minbarRightCheek = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.20, 1.48, 3.16)),
    minbarMarbleMat
  );
  minbarRightCheek.position.set(0.94, 0.84, 0);
  // Tall rear carved marble pulpit side panels under the upper cupola
  const minbarColliderParts: THREE.Mesh[] = [];
  for (const sx of [-0.94, 0.94]) {
    const rearPanel = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.20, 2.95, 1.24)),
      minbarMarbleMat
    );
    rearPanel.position.set(sx, 1.52, 0.96);
    minbarGroup.add(rearPanel);
    minbarColliderParts.push(rearPanel);
  }
  // Rear carved marble wall flush with Qiblah inner wall (world z = 58.70 + 1.54 + 0.12 = 60.36)
  const minbarBackWall = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.92, 3.15, 0.24)),
    minbarMarbleMat
  );
  minbarBackWall.position.set(0, 1.62, 1.54);
  // Top pulpit platform slab
  const minbarTopDeck = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.00, 0.24, 1.22)),
    interiorMarbleMat
  );
  minbarTopDeck.position.set(0, 2.94, 0.96);
  // Ascending sculpted white marble staircase (8 steps leading up toward Qiblah platform)
  for (let s = 0; s < 8; s++) {
    const stepH = 0.32;
    const step = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.66, stepH, 0.28)),
      interiorMarbleMat
    );
    step.position.set(0, 0.24 + s * stepH, -1.24 + s * 0.22);
    minbarGroup.add(step);
    minbarColliderParts.push(step);
    const riser = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.68, 0.036, 0.036)),
      goldMat
    );
    riser.position.set(0, 0.38 + s * stepH, -1.38 + s * 0.22);
    minbarGroup.add(riser);
  }
  // Ornate Front Entrance Portal facing North (-Z): twin marble columns + carved wood & gilded double doors
  for (const sx of [-0.86, 0.86]) {
    const pCol = new THREE.Mesh(track(new THREE.CylinderGeometry(0.13, 0.15, 3.35, 14)), interiorMarbleMat);
    pCol.position.set(sx, 1.78, -1.56);
    const pCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.20, 0.14, 0.30, 12)), goldMat);
    pCap.position.set(sx, 3.54, -1.56);
    minbarGroup.add(pCol, pCap);
    minbarColliderParts.push(pCol);
  }
  // Pointed gilded portal pediment & frieze above Minbar entrance
  const minbarPortalHeader = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.08, 0.52, 0.30)),
    minbarMarbleMat
  );
  minbarPortalHeader.position.set(0, 3.88, -1.54);
  const minbarPortalCrown = new THREE.Mesh(
    track(new THREE.ConeGeometry(1.06, 0.66, 4)),
    goldMat
  );
  minbarPortalCrown.rotation.y = Math.PI / 4;
  minbarPortalCrown.position.set(0, 4.46, -1.54);
  // Carved dark wood & gilded relief entrance door leaves
  const minbarDoorsGroup: THREE.Mesh[] = [];
  for (const side of [-0.36, 0.36]) {
    const leaf = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.68, 2.60, 0.09)),
      darkWoodMat
    );
    leaf.position.set(side, 1.48, -1.54);
    const trim = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.50, 2.24, 0.11)),
      goldMat
    );
    trim.position.set(side, 1.48, -1.54);
    const innerPanel = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.42, 2.10, 0.12)),
      darkWoodMat
    );
    innerPanel.position.set(side, 1.48, -1.54);
    minbarGroup.add(leaf, trim, innerPanel);
    minbarDoorsGroup.push(leaf);
  }
  // Angled carved marble & gold stair balustrades flanking both sides
  for (const sx of [-0.94, 0.94]) {
    const handrail = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.12, 0.16, 2.48)),
      goldMat
    );
    handrail.position.set(sx, 2.28, -0.35);
    handrail.rotation.x = -0.82;
    minbarGroup.add(handrail);
  }
  // Four slender white marble columns supporting upper Ottoman cupola canopy
  for (const sx of [-0.80, 0.80]) {
    for (const sz of [0.44, 1.48]) {
      const post = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.095, 0.105, 2.24, 12)),
        interiorMarbleMat
      );
      post.position.set(sx, 4.14, sz);
      const pCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.105, 0.22, 12)), goldMat);
      pCap.position.set(sx, 5.26, sz);
      minbarGroup.add(post, pCap);
      minbarColliderParts.push(post);
    }
  }
  // Ornate gilded entablature & sculpted white-and-gold conical Ottoman cupola + crescent finial
  const minbarCanopyCornice = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.00, 0.32, 1.32)),
    minbarMarbleMat
  );
  minbarCanopyCornice.position.set(0, 5.44, 0.96);
  const minbarGoldTrim = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.12, 0.12, 1.44)),
    goldMat
  );
  minbarGoldTrim.position.set(0, 5.64, 0.96);
  const minbarCupola = new THREE.Mesh(
    track(new THREE.ConeGeometry(1.04, 2.20, 16)),
    minbarMarbleMat
  );
  minbarCupola.position.set(0, 6.78, 0.96);
  const minbarCupolaCap = new THREE.Mesh(
    track(new THREE.ConeGeometry(0.32, 0.62, 12)),
    goldMat
  );
  minbarCupolaCap.position.set(0, 7.90, 0.96);
  const minbarCrescent = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.20, 0.04, 8, 18, Math.PI * 1.45)),
    nightGoldGlowMat
  );
  minbarCrescent.rotation.z = Math.PI * 0.35;
  minbarCrescent.position.set(0, 8.42, 0.96);
  const minbarCollisionProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.22, 8.6, 3.36)),
    collisionProxyMat
  );
  minbarCollisionProxy.position.set(0, 4.3, 0);
  minbarGroup.add(
    minbarFloorPlinth,
    minbarLeftCheek,
    minbarRightCheek,
    minbarBackWall,
    minbarTopDeck,
    minbarPortalHeader,
    minbarPortalCrown,
    minbarCanopyCornice,
    minbarGoldTrim,
    minbarCupola,
    minbarCupolaCap,
    minbarCrescent,
    minbarCollisionProxy
  );
  root.add(minbarGroup);
  occluderMeshes.push(
    minbarCollisionProxy,
    minbarFloorPlinth,
    minbarLeftCheek,
    minbarRightCheek,
    minbarBackWall,
    minbarTopDeck,
    minbarPortalHeader,
    minbarCanopyCornice,
    minbarCupola,
    ...minbarDoorsGroup,
    ...minbarColliderParts
  );
  wallAabbs.push({ minX: 14.85, maxX: 17.15, minZ: 56.95, maxZ: 60.45 });

  // 4. Dikkat al-Aghawat / Al-Mukabbariyah (المكبرية) in Northern Rawdah [22.2, D.floorY, 39.2]
  const dikkahGroup = new THREE.Group();
  dikkahGroup.position.set(22.2, D.floorY, 39.2);
  // Carved white marble platform slab + ornamental carved relief apron + gilded cornice trim
  const dikkahDeck = new THREE.Mesh(track(new THREE.BoxGeometry(3.45, 0.26, 3.45)), interiorMarbleMat);
  dikkahDeck.position.y = 1.62;
  const dikkahApron = new THREE.Mesh(track(new THREE.BoxGeometry(3.56, 0.32, 3.56)), minbarMarbleMat);
  dikkahApron.position.y = 1.38;
  const dikkahGoldBelt = new THREE.Mesh(track(new THREE.BoxGeometry(3.62, 0.08, 3.62)), goldMat);
  dikkahGoldBelt.position.y = 1.74;
  dikkahGroup.add(dikkahDeck, dikkahApron, dikkahGoldBelt);
  // 4 Octagonal sculpted white marble legs with gilded collars & capitals
  [-1.38, 1.38].forEach((px) => {
    [-1.38, 1.38].forEach((pz) => {
      const legGeo = new THREE.CylinderGeometry(0.18, 0.21, 1.32, 8);
      legGeo.rotateY(Math.PI / 8);
      const leg = new THREE.Mesh(track(legGeo), interiorMarbleMat);
      leg.position.set(px, 0.66, pz);
      const baseRing = new THREE.Mesh(track(new THREE.CylinderGeometry(0.25, 0.28, 0.14, 12)), goldMat);
      baseRing.position.set(px, 0.07, pz);
      const topCap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.20, 0.20, 12)), goldMat);
      topCap.position.set(px, 1.24, pz);
      dikkahGroup.add(leg, baseRing, topCap);
    });
  });
  // Elegant open gilded-brass railing balustrade (درابزين نحاسي مذهب) around top edge (stair opening on North -Z)
  const addDikkahRailSpan = (x1: number, z1: number, x2: number, z2: number) => {
    const spanLen = Math.hypot(x2 - x1, z2 - z1);
    const angle = Math.atan2(x2 - x1, z2 - z1);
    const railGroup = new THREE.Group();
    railGroup.position.set((x1 + x2) * 0.5, 1.78, (z1 + z2) * 0.5);
    railGroup.rotation.y = angle;
    const topBar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.04, spanLen, 10)), goldMat);
    topBar.rotation.x = Math.PI / 2;
    topBar.position.y = 0.88;
    const midBar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, spanLen, 10)), goldMat);
    midBar.rotation.x = Math.PI / 2;
    midBar.position.y = 0.44;
    const botBar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.036, 0.036, spanLen, 10)), goldMat);
    botBar.rotation.x = Math.PI / 2;
    botBar.position.y = 0.06;
    railGroup.add(topBar, midBar, botBar);
    const balCount = Math.max(3, Math.round(spanLen / 0.34));
    for (let b = 0; b <= balCount; b++) {
      const bz = -spanLen * 0.5 + (b / balCount) * spanLen;
      const bal = new THREE.Mesh(track(new THREE.CylinderGeometry(0.025, 0.032, 0.88, 8)), goldMat);
      bal.position.set(0, 0.44, bz);
      railGroup.add(bal);
    }
    dikkahGroup.add(railGroup);
  };
  addDikkahRailSpan(-1.58, -1.58, -1.58, 1.58); // West railing
  addDikkahRailSpan(1.58, -1.58, 1.58, 1.58); // East railing
  addDikkahRailSpan(-1.58, 1.58, 1.58, 1.58); // South railing
  addDikkahRailSpan(-1.58, -1.58, -0.58, -1.58); // North-West half rail flanking stairs
  addDikkahRailSpan(0.58, -1.58, 1.58, -1.58); // North-East half rail flanking stairs
  // Corner gilded brass post finials
  for (const [cx, cz] of [
    [-1.58, -1.58],
    [1.58, -1.58],
    [-1.58, 1.58],
    [1.58, 1.58],
    [-0.58, -1.58],
    [0.58, -1.58],
  ]) {
    const newel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.055, 0.96, 10)), goldMat);
    newel.position.set(cx, 2.26, cz);
    const finial = new THREE.Mesh(track(new THREE.SphereGeometry(0.085, 10, 10)), nightGoldGlowMat);
    finial.position.set(cx, 2.78, cz);
    dikkahGroup.add(newel, finial);
  }
  // White marble North access steps
  for (let s = 0; s < 5; s++) {
    const step = new THREE.Mesh(track(new THREE.BoxGeometry(1.06, 0.32, 0.34)), interiorMarbleMat);
    step.position.set(0, 0.16 + s * 0.32, -2.55 + s * 0.26);
    dikkahGroup.add(step);
  }
  const dikkahCollisionProxy = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.62, 2.9, 4.45)),
    collisionProxyMat
  );
  dikkahCollisionProxy.position.set(0, 1.45, -0.45);
  dikkahGroup.add(dikkahCollisionProxy);
  root.add(dikkahGroup);
  occluderMeshes.push(dikkahCollisionProxy, dikkahDeck, dikkahApron);
  wallAabbs.push({ minX: 20.38, maxX: 24.02, minZ: 36.5, maxZ: 41.0 });

  // 5. Historical Named & Companion Pillars of Al-Rawdah al-Sharifah (أساطين الروضة التاريخية الموحدة بالرخام الأبيض المذهب)
  const rawdahFloorPlinthGeo = track(buildHistoricOctPlinthGeo(0.84, 0.68, 0.26));
  const rawdahDadoBodyGeo = new THREE.CylinderGeometry(0.64, 0.67, 2.46, 8);
  rawdahDadoBodyGeo.rotateY(Math.PI / 8);
  track(rawdahDadoBodyGeo);
  const rawdahDadoCorniceGeo = track(new THREE.CylinderGeometry(0.71, 0.67, 0.14, 16));
  const rawdahShaftGeo = track(new THREE.CylinderGeometry(0.45, 0.48, 2.58, 20));
  const rawdahNeckCollarGeo = track(new THREE.CylinderGeometry(0.51, 0.49, 0.46, 20));
  const rawdahCorinthianCapGeo = track(buildGoldCapitalGeo(0.62, 0.94));
  const rawdahVoluteGeo = track(new THREE.TorusGeometry(0.11, 0.036, 6, 12));
  const rawdahMarbleAbacusGeo = track(new THREE.BoxGeometry(1.32, 0.18, 1.32));
  const rawdahMedallionDiskGeo = track(new THREE.CircleGeometry(0.39, 28));
  const rawdahMedallionWreathGeo = track(new THREE.TorusGeometry(0.40, 0.042, 8, 28));
  const rawdahGoldCrownBlockGeo = track(new THREE.BoxGeometry(1.36, 4.68, 1.36));
  const sharedGreyImpostGeo = getSharedGreyImpostGeo();

  const mountRawdahWhiteGoldPillar = (px: number, pz: number, labelAr: string, xzScale = 1) => {
    const pGroup = new THREE.Group();
    pGroup.position.set(px, D.floorY, pz);
    pGroup.scale.set(xzScale, 1, xzScale);

    // 1. Stepped White & Gold Floor Base (0..0.26m)
    const pFloorBase = new THREE.Mesh(rawdahFloorPlinthGeo, interiorMarbleMat);

    // 2. 8-Paneled White & Gold Dado Cladding (0.26..2.72m)
    const pDado = new THREE.Mesh(rawdahDadoBodyGeo, rawdahDadoMat);
    pDado.position.y = 1.49;
    const pDadoCornice = new THREE.Mesh(rawdahDadoCorniceGeo, goldMat);
    pDadoCornice.position.y = 2.75;

    // 3. Crisp White & Gold Veined Marble Upper Shaft (2.82..5.40m)
    const pShaft = new THREE.Mesh(rawdahShaftGeo, rawdahShaftMat);
    pShaft.position.y = 4.08;

    // 4. Prominent Emerald-Green & Gold Wreath Calligraphic Medallions on 4 sides (+Z, -Z, -X, +X)
    const medalTex = track(createRawdahMedallionTexture(labelAr, maxAniso));
    const medalMat = track(
      new THREE.MeshStandardMaterial({
        map: medalTex,
        roughness: 0.28,
        metalness: 0.34,
      })
    );
    for (const [mx, mz, ry] of [
      [0, 0.49, 0],
      [0, -0.49, Math.PI],
      [-0.49, 0, -Math.PI / 2],
      [0.49, 0, Math.PI / 2],
    ]) {
      const mDisc = new THREE.Mesh(rawdahMedallionDiskGeo, medalMat);
      mDisc.position.set(mx, 3.36, mz);
      mDisc.rotation.y = ry;
      pGroup.add(mDisc);

      const mWreath = new THREE.Mesh(rawdahMedallionWreathGeo, goldMat);
      mWreath.position.set(mx * 0.98, 3.36, mz * 0.98);
      mWreath.rotation.y = ry;
      pGroup.add(mWreath);
    }

    // 5. Emerald-Green & Gold Calligraphic Collar Band beneath Capital (5.26..5.72m)
    const pCollar = new THREE.Mesh(rawdahNeckCollarGeo, rawdahNeckCollarMat);
    pCollar.position.y = 5.49;

    // 6. Sculpted Gilded Corinthian Acanthus Capital + 4 Corner Volutes + White Marble Abacus (5.72..6.76m)
    const pCap = new THREE.Mesh(rawdahCorinthianCapGeo, rawdahCapMat);
    pCap.position.y = 5.66;
    for (const sx of [-0.50, 0.50]) {
      for (const sz of [-0.50, 0.50]) {
        const volute = new THREE.Mesh(rawdahVoluteGeo, goldMat);
        volute.position.set(sx, 6.46, sz);
        volute.rotation.y = Math.atan2(sx, sz);
        pGroup.add(volute);
      }
    }
    const pAbacus = new THREE.Mesh(rawdahMarbleAbacusGeo, interiorMarbleMat);
    pAbacus.position.y = 6.74;

    // 7. Carved Sandstone Impost & Gilded Cornice Crown supporting Pointed Rawdah Arches seamlessly to ceiling
    const pImpost = new THREE.Mesh(sharedGreyImpostGeo, oldHaramImpostMat);
    pImpost.position.y = 6.80;
    const pCrownSpring = new THREE.Mesh(rawdahGoldCrownBlockGeo, oldHaramImpostMat);
    pCrownSpring.position.y = 9.88;
    const pCrownTrim = new THREE.Mesh(track(new THREE.BoxGeometry(1.44, 0.10, 1.44)), goldMat);
    pCrownTrim.position.y = 7.58;

    pGroup.add(pFloorBase, pDado, pDadoCornice, pShaft, pCollar, pCap, pAbacus, pImpost, pCrownSpring, pCrownTrim);
    root.add(pGroup);
    occluderMeshes.push(pFloorBase, pDado, pDadoCornice, pShaft, pCollar, pCap, pAbacus, pImpost, pCrownSpring);
    const isMuwajahahCol = Math.abs(px - 34.45) < 0.1 && Math.abs(pz - 52.3) < 0.25;
    const plinthBoundR = 0.94 * xzScale;
    circleCols.push({
      x: px,
      z: pz,
      r: isMuwajahahCol ? Math.max(0.82, plinthBoundR) : plinthBoundR,
    });
  };

  RAWDAH_PILLARS.forEach((rp) => {
    mountRawdahWhiteGoldPillar(rp.x, rp.z, rp.nameAr);
  });
  rawdahCompanionCols.forEach((rc) => {
    mountRawdahWhiteGoldPillar(rc.x, rc.z, rc.labelAr, rc.xzScale ?? 1);
  });

  // 5b. Pointed Ornate Islamic Architectural Arches & Floral Ottoman Spandrels connecting Rawdah Pillars to Ceiling
  const rawdahOrnateArchMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createRawdahOrnateArchTexture(maxAniso)),
      roughness: 0.36,
      metalness: 0.24,
      emissive: 0x2b1b06,
      emissiveIntensity: 0.08,
    })
  );
  const rawdahOrnateSpandrelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: track(createRawdahOrnateSpandrelTexture(maxAniso)),
      roughness: 0.44,
      metalness: 0.08,
    })
  );

  const buildCustomSpanPointedArch = (x1: number, z1: number, x2: number, z2: number) => {
    const dist = Math.hypot(x2 - x1, z2 - z1);
    if (dist < 2.2) return;
    const archSpringY = D.floorY + 7.56;
    const topY = Math.max(2.4, D.roofHeight - 0.14 - archSpringY);
    const halfSpan = Math.max(0.95, dist * 0.5 - 0.48);
    const archThick = 0.54;
    const archRise = Math.min(topY - archThick - 0.14, Math.max(1.55, halfSpan * 0.66));
    const hdA = 0.42;
    const hdS = 0.32;

    const evalRightBezier = (t: number): [number, number, number, number] => {
      const p0x = 0;
      const p0y = archRise;
      const p1x = 0.46 * halfSpan;
      const p1y = 0.88 * archRise;
      const p2x = 1.0 * halfSpan;
      const p2y = 0.56 * archRise;
      const p3x = halfSpan;
      const p3y = 0;

      const mt = 1 - t;
      const x = mt * mt * mt * p0x + 3 * mt * mt * t * p1x + 3 * mt * t * t * p2x + t * t * t * p3x;
      const y = mt * mt * mt * p0y + 3 * mt * mt * t * p1y + 3 * mt * t * t * p2y + t * t * t * p3y;

      const dx = 3 * mt * mt * (p1x - p0x) + 6 * mt * t * (p2x - p1x) + 3 * t * t * (p3x - p2x);
      const dy = 3 * mt * mt * (p1y - p0y) + 6 * mt * t * (p2y - p1y) + 3 * t * t * (p3y - p2y);
      const len = Math.hypot(dx, dy) || 1;
      return [x, y, -dy / len, dx / len];
    };

    const halfSegs = 12;
    const inPts: Array<[number, number]> = [];
    const outPts: Array<[number, number]> = [];
    for (let i = halfSegs; i >= 1; i--) {
      const [rx, ry, rnx, rny] = evalRightBezier(i / halfSegs);
      inPts.push([-rx, ry]);
      outPts.push([-rx - rnx * archThick, ry + rny * archThick]);
    }
    inPts.push([0, archRise]);
    outPts.push([0, Math.min(topY - 0.04, archRise + archThick * 1.06)]);
    for (let i = 1; i <= halfSegs; i++) {
      const [rx, ry, rnx, rny] = evalRightBezier(i / halfSegs);
      inPts.push([rx, ry]);
      outPts.push([rx + rnx * archThick, ry + rny * archThick]);
    }

    const pushQuad = (
      arrPos: number[],
      arrUv: number[],
      p0: [number, number, number],
      p1: [number, number, number],
      p2: [number, number, number],
      p3: [number, number, number],
      u0: number,
      v0: number,
      u1: number,
      v1: number
    ) => {
      arrPos.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
      arrUv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    };

    const aPos: number[] = [];
    const aUv: number[] = [];
    const sPos: number[] = [];
    const sUv: number[] = [];
    for (let i = 0; i < inPts.length - 1; i++) {
      const [ix0, iy0] = inPts[i];
      const [ox0, oy0] = outPts[i];
      const [ix1, iy1] = inPts[i + 1];
      const [ox1, oy1] = outPts[i + 1];
      const u0 = i * 0.45;
      const u1 = (i + 1) * 0.45;
      pushQuad(aPos, aUv, [ix0, iy0, hdA], [ix1, iy1, hdA], [ox1, oy1, hdA], [ox0, oy0, hdA], u0, 0, u1, 1);
      pushQuad(aPos, aUv, [ix1, iy1, -hdA], [ix0, iy0, -hdA], [ox0, oy0, -hdA], [ox1, oy1, -hdA], u0, 0, u1, 1);
      pushQuad(aPos, aUv, [ix0, iy0, -hdA], [ix1, iy1, -hdA], [ix1, iy1, hdA], [ix0, iy0, hdA], u0, 0, u1, 1);
      pushQuad(aPos, aUv, [ox0, oy0, hdA], [ox1, oy1, hdA], [ox1, oy1, -hdA], [ox0, oy0, -hdA], u0, 0, u1, 1);

      const sy0 = Math.min(topY, oy0);
      const sy1 = Math.min(topY, oy1);
      const su0 = (ox0 + halfSpan) / (halfSpan * 2);
      const su1 = (ox1 + halfSpan) / (halfSpan * 2);
      pushQuad(sPos, sUv, [ox0, sy0, hdS], [ox1, sy1, hdS], [ox1, topY, hdS], [ox0, topY, hdS], su0, sy0 / topY, su1, 1);
      pushQuad(sPos, sUv, [ox1, sy1, -hdS], [ox0, sy0, -hdS], [ox0, topY, -hdS], [ox1, topY, -hdS], su1, sy1 / topY, su0, 1);
    }

    for (const side of [-1, 1]) {
      const xIn = side * halfSpan;
      const xOut = side * (dist * 0.5);
      const lx0 = Math.min(xIn, xOut);
      const lx1 = Math.max(xIn, xOut);
      pushQuad(sPos, sUv, [lx0, 0, hdS], [lx1, 0, hdS], [lx1, topY, hdS], [lx0, topY, hdS], 0, 0, 0.12, 1);
      pushQuad(sPos, sUv, [lx1, 0, -hdS], [lx0, 0, -hdS], [lx0, topY, -hdS], [lx1, topY, -hdS], 0, 0, 0.12, 1);
    }

    const archGeo = track(new THREE.BufferGeometry());
    archGeo.setAttribute('position', new THREE.Float32BufferAttribute(aPos, 3));
    archGeo.setAttribute('uv', new THREE.Float32BufferAttribute(aUv, 2));
    archGeo.computeVertexNormals();

    const spGeo = track(new THREE.BufferGeometry());
    spGeo.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
    spGeo.setAttribute('uv', new THREE.Float32BufferAttribute(sUv, 2));
    spGeo.computeVertexNormals();

    const archGroup = new THREE.Group();
    archGroup.position.set((x1 + x2) * 0.5, archSpringY, (z1 + z2) * 0.5);
    archGroup.rotation.y = Math.atan2(-(z2 - z1), x2 - x1);
    archGroup.add(
      new THREE.Mesh(archGeo, rawdahOrnateArchMat),
      new THREE.Mesh(spGeo, rawdahOrnateSpandrelMat)
    );
    root.add(archGroup);
  };

  const rawdahArchPairs: Array<[number, number, number, number]> = [
    // East Rawdah arcade line bordering Al-Hujrah al-Nabawiyyah
    [25.0, 25.0, 24.8, 36.2],
    [24.8, 36.2, 24.8, 40.0],
    [24.8, 40.0, 24.8, 46.0],
    [24.8, 46.0, 24.8, 50.6],
    [24.8, 50.6, 24.8, 60.2],
    // Central Rawdah longitudinal & transversal bays bridging pillars to Qiblah & adjacent arcades
    [19.0, 46.0, 24.8, 46.0],
    [19.0, 46.0, 20.0, 52.0],
    [20.0, 52.0, 24.8, 50.6],
    [20.0, 52.0, 20.0, 60.2],
    [19.0, 46.0, 5.0, 45.0],
    [20.0, 52.0, 5.0, 55.0],
    [24.8, 36.2, 15.0, 25.0],
  ];
  rawdahArchPairs.forEach(([ax1, az1, ax2, az2]) => buildCustomSpanPointedArch(ax1, az1, ax2, az2));

  // Register locally created PBR materials for env-map compensation
  ctx.registerEnvCompensatedMat({ mat: hujrahCurtainMat, baseMetalness: 0.08, baseRoughness: 0.64, baseEmissiveHex: 0x052412 });
  ctx.registerEnvCompensatedMat({ mat: grilleMat, baseMetalness: 0.52, baseRoughness: 0.34, baseEmissiveHex: 0x082214 });
  ctx.registerEnvCompensatedMat({ mat: muwajahahMat, baseMetalness: 0.48, baseRoughness: 0.32, baseEmissiveHex: 0x0b2b18 });
  ctx.registerEnvCompensatedMat({ mat: mihrabMosaicMat, baseMetalness: 0.24, baseRoughness: 0.26, baseEmissiveHex: 0x2b1d07 });
  ctx.registerEnvCompensatedMat({ mat: minbarMarbleMat, baseMetalness: 0.08, baseRoughness: 0.26, baseEmissiveHex: 0x000000 });
  ctx.registerEnvCompensatedMat({ mat: rawdahOrnateArchMat, baseMetalness: 0.24, baseRoughness: 0.36, baseEmissiveHex: 0x2b1b06 });
  ctx.registerEnvCompensatedMat({ mat: rawdahOrnateSpandrelMat, baseMetalness: 0.08, baseRoughness: 0.44, baseEmissiveHex: 0x000000 });
}
