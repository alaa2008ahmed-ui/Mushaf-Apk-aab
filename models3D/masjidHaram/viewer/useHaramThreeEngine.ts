import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  HARAM_DIMENSIONS,
  HARAM_GATES,
  HARAM_LANDMARKS,
  HaramGateInfo,
  HaramLandmarkInfo,
  KAABA_INTERIOR_HOTSPOTS,
  TOUR_EXTERIOR_ORIGINS,
  UMRAH_3D_TOUR_STOPS,
} from '../masjidHaram3DData';
import {
  buildMasjidHaramScene,
  getMasaGroundHeightAt,
  HaramSceneHandles,
  HeroCharacterType,
  MASA_SUMMIT_STAND_Z,
  TourHeroState,
} from '../masjidHaram3DScene';
import {
  clearTextureCanvasCache,
  prewarmHaramTextureCanvases,
  setTextureResolutionScale,
} from '../masjidHaram3DTextures';
import {
  AdaptiveQualityController,
  applyDirectionalShadowQuality,
  detectLowEndDevice,
  disposeSceneResources,
  getAdaptiveTextureScale,
  getCappedPixelRatio,
} from '../../shared/performance/threePerformanceOptimizer';
import type {
  HaramEngineStateSetters,
  HaramViewerMutableRefs,
  ProjectedPin,
} from './viewerTypes';
import {
  _camForwardVec,
  _camMoveVec,
  _camOffsetVec,
  _heroFocusVec,
  _heroNext,
  _heroPos,
  _pinchHitTmp,
  _pinchNdc,
  _pinchRaycaster,
  _pinchTargetAnchor,
  _pinchToTargetTmp,
  _prevCamPos,
  _projVec,
  _pushDeltaVec,
  _pushDirVec,
  _tourCamPos,
  _tourCamTarget,
  _visTestVec,
  _walkForward,
  _walkRight,
  detectSoftwareWebGL,
  EXPLORE_LANDMARK_SET,
  EXTERIOR_TOUR_LANDMARK_SET,
  getLandmarkPinYOffset,
  KAABA_INTERIOR_CAM_POS,
  KAABA_INTERIOR_DEFAULT_FOV,
  KAABA_INTERIOR_MAX_FOV,
  KAABA_INTERIOR_MIN_FOV,
  TOUR_RITUAL_LANDMARK_SETS,
} from './tourAndMathHelpers';
import { createHaramTourFrameUpdater } from './haramTourChoreography';

export interface UseHaramThreeEngineParams {
  initialFocus: 'exterior' | 'kaaba' | 'gates' | 'masa' | 'walk' | 'tour';
  tourOnly: boolean;
  isEn: boolean;
  refs: HaramViewerMutableRefs;
  setters: HaramEngineStateSetters;
  handleSelectGate: (gate: HaramGateInfo, enterInside?: boolean) => void;
  handleTourStop: (idx: number, autoPlay?: boolean) => void;
}

export const useHaramThreeEngine = ({
  initialFocus,
  tourOnly,
  isEn,
  refs,
  setters,
  handleSelectGate,
  handleTourStop,
}: UseHaramThreeEngineParams) => {
  const callbacksRef = useRef({ handleSelectGate, handleTourStop });
  callbacksRef.current = { handleSelectGate, handleTourStop };

  useEffect(() => {
    const container = refs.mountRef.current;
    if (!container) return;

    let outerDisposed = false;
    let initRaf = 0;
    let cleanupScene: (() => void) | null = null;

    const initScene = () => {
      if (outerDisposed) return;

      const isSoftwareGl = detectSoftwareWebGL();
      const isHighDpi =
        (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1) > 1.25;
      const initialPreset = refs.qualityPresetRef.current;
      setTextureResolutionScale(getAdaptiveTextureScale(initialPreset));
      prewarmHaramTextureCanvases();
      const qualityCtrl = new AdaptiveQualityController(isSoftwareGl, initialPreset);
      const isMobileDevice =
        typeof navigator !== 'undefined' &&
        /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
      const useLogDepth =
        !isSoftwareGl &&
        !isMobileDevice &&
        !detectLowEndDevice() &&
        initialPreset === 'high';
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl && !isHighDpi && !detectLowEndDevice(),
          powerPreference: isSoftwareGl ? 'low-power' : 'high-performance',
          logarithmicDepthBuffer: useLogDepth,
        });
      } catch {
        try {
          renderer = new THREE.WebGLRenderer({
            antialias: false,
            powerPreference: 'default',
            logarithmicDepthBuffer: false,
          });
        } catch (err) {
          console.error('Failed to initialize WebGLRenderer:', err);
          setters.setWebglError(true);
          return;
        }
      }

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = qualityCtrl.getPreset() === 'eco' ? 1.14 : 1.08;
      renderer.setPixelRatio(
        getCappedPixelRatio(qualityCtrl.state.maxPixelRatio, isSoftwareGl)
      );
      renderer.shadowMap.enabled = false;

      const width = container.clientWidth || window.innerWidth;
      const height = container.clientHeight || window.innerHeight;
      renderer.setSize(width, height);
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.touchAction = 'none';
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      refs.threeSceneRef.current = scene;

      let envRT: THREE.WebGLRenderTarget | null = null;
      const ensureEnvRT = (): THREE.WebGLRenderTarget | null => {
        if (!envRT) {
          try {
            const pmrem = new THREE.PMREMGenerator(renderer);
            envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
            pmrem.dispose();
          } catch {
            return null;
          }
        }
        return envRT;
      };
      scene.environment = qualityCtrl.state.enableEnvMap
        ? ensureEnvRT()?.texture ?? null
        : null;

      const camera = new THREE.PerspectiveCamera(54, width / height, 0.6, 2400);
      const startLm =
        HARAM_LANDMARKS.find((l) =>
          initialFocus === 'kaaba'
            ? l.id === 'kaaba'
            : initialFocus === 'masa'
              ? l.id === 'safa-marwah'
              : l.id === 'exterior-overview'
        ) || HARAM_LANDMARKS[0];
      const isImmediateTourStart = tourOnly || initialFocus === 'tour';
      const startOrigin = TOUR_EXTERIOR_ORIGINS[0];
      const startHeroX = startOrigin.step1End[0];
      const startHeroZ = startOrigin.step1End[2];
      if (isImmediateTourStart) {
        const isPortrait = width < height;
        if (isPortrait) {
          camera.position.set(startHeroX + 1.8, 3.95, startHeroZ + 12.2);
        } else {
          camera.position.set(startHeroX + 1.6, 3.65, startHeroZ + 10.6);
        }
      } else {
        camera.position.set(...startLm.cameraOffset);
      }
      refs.cameraRef.current = camera;

      const ORBIT_MIN_DISTANCE = 3;
      const ORBIT_MAX_DISTANCE = 480;
      const ORBIT_ZOOM_SPEED = 1.2;
      const ORBIT_DAMPING_FACTOR = 0.08;
      const CAM_WALL_CLEARANCE = 2.5;
      const CAM_MIN_FLOOR_Y = 1.8;
      const TARGET_MIN_Y = 1.5;
      const TARGET_MAX_Y = 155;

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = ORBIT_DAMPING_FACTOR;
      controls.zoomSpeed = ORBIT_ZOOM_SPEED;
      controls.screenSpacePanning = false;
      controls.minDistance = ORBIT_MIN_DISTANCE;
      controls.maxDistance = ORBIT_MAX_DISTANCE;
      controls.maxPolarAngle = Math.PI * 0.72;
      if (isImmediateTourStart) {
        controls.target.set(startHeroX, 0.22 + 1.02, startHeroZ);
        camera.lookAt(controls.target);
        camera.updateMatrixWorld();
      } else {
        controls.target.set(...startLm.targetOffset);
        controls.target.y = THREE.MathUtils.clamp(
          controls.target.y,
          TARGET_MIN_Y,
          TARGET_MAX_Y
        );
      }
      camera.position.y = Math.max(camera.position.y, CAM_MIN_FLOOR_Y);
      controls.enabled = refs.modeRef.current === 'orbit';
      refs.controlsRef.current = controls;

      let lastInteractionMs = performance.now();
      const markActive = () => {
        lastInteractionMs = performance.now();
      };

      const onControlStart = () => {
        markActive();
        refs.camAnimRef.current.active = false;
        refs.tourFollowCamRef.current = false;
        refs.tourFollowTrackRef.current.active = false;
      };
      controls.addEventListener('start', onControlStart);
      controls.addEventListener('change', markActive);

      let handles: HaramSceneHandles;
      let unsubLivePrayer: (() => void) | null = null;
      const shadowLights: THREE.DirectionalLight[] = [];
      const syncRendererQuality = () => {
        renderer.setPixelRatio(
          getCappedPixelRatio(qualityCtrl.state.maxPixelRatio, isSoftwareGl)
        );
        applyDirectionalShadowQuality(
          renderer,
          shadowLights,
          qualityCtrl.state.shadowMode,
          isSoftwareGl
        );
        renderer.toneMappingExposure =
          qualityCtrl.getPreset() === 'eco'
            ? qualityCtrl.state.enableEnvMap
              ? 1.14
              : 1.24
            : 1.08;
        scene.environment = qualityCtrl.state.enableEnvMap
          ? ensureEnvRT()?.texture ?? null
          : null;
      };
      try {
        handles = buildMasjidHaramScene(renderer, isSoftwareGl);
        handles.setTourCrowdFilter(refs.dockTabRef.current === 'tour' || tourOnly);
        handles.setSurroundingLandmarksVisible(
          !tourOnly &&
            refs.dockTabRef.current !== 'tour' &&
            refs.showSurroundingLandmarksRef.current
        );
        handles.setPrayerSyncMode('individual');
        scene.add(handles.root);
        handles.applyLighting(refs.lightingRef.current, scene);
        if (handles.sunLight) {
          shadowLights.push(handles.sunLight);
        }
        syncRendererQuality();
        if (refs.roofCutawayRef.current > 0) {
          handles.setRoofCutaway(refs.roofCutawayRef.current);
        }
        refs.sceneHandlesRef.current = handles;
        unsubLivePrayer = handles.makkahLivePrayer.subscribe((snap) => {
          setters.setMakkahLivePrayerSnap(snap);
        });
        refs.applyQualityPresetRef.current = (nextPreset) => {
          qualityCtrl.setPreset(nextPreset);
          syncRendererQuality();
          markActive();
        };
        refs.bumpActivityRef.current = markActive;
      } catch (err) {
        console.error('Failed to build Masjid al-Haram 3D scene:', err);
        controls.removeEventListener('start', onControlStart);
        controls.removeEventListener('change', markActive);
        controls.dispose();
        disposeSceneResources(scene, envRT ? [envRT] : [], renderer);
        clearTextureCanvasCache();
        renderer.dispose();
        setters.setWebglError(true);
        return;
      }

      const raycaster = new THREE.Raycaster();
      raycaster.layers.set(1);
      const pointerNdc = new THREE.Vector2();
      const activePointers = new Set<number>();
      const activePointerCoords = new Map<number, { x: number; y: number }>();
      let pinchPrevDist = 0;
      let pinchFocusActive = false;
      let pinchTargetSteerPulse = 0;
      let zoomInPushPulse = 0;
      let isZoomingInInput = false;
      let isZoomingOutInput = false;

      const raycastPinchPointToTarget = (
        clientX: number,
        clientY: number
      ): boolean => {
        if (refs.modeRef.current !== 'orbit') return false;
        const rect = renderer.domElement.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return false;
        _pinchNdc.set(
          ((clientX - rect.left) / rect.width) * 2 - 1,
          -((clientY - rect.top) / rect.height) * 2 + 1
        );
        _pinchRaycaster.layers.set(0);
        _pinchRaycaster.setFromCamera(_pinchNdc, camera);
        const hitDist = handles.raycastHaramStructure(
          _pinchRaycaster.ray.origin,
          _pinchRaycaster.ray.direction,
          0.5,
          650,
          _pinchHitTmp
        );
        if (hitDist < Infinity) {
          _pinchTargetAnchor.copy(_pinchHitTmp);
          _pinchTargetAnchor.y = THREE.MathUtils.clamp(
            _pinchTargetAnchor.y,
            TARGET_MIN_Y,
            TARGET_MAX_Y
          );
          return true;
        }
        if (_pinchRaycaster.ray.direction.y < -0.02) {
          const planeT =
            (0.15 - _pinchRaycaster.ray.origin.y) /
            _pinchRaycaster.ray.direction.y;
          if (planeT > 0.5 && planeT <= 650) {
            _pinchTargetAnchor
              .copy(_pinchRaycaster.ray.origin)
              .addScaledVector(_pinchRaycaster.ray.direction, planeT);
            _pinchTargetAnchor.y = THREE.MathUtils.clamp(
              _pinchTargetAnchor.y,
              TARGET_MIN_Y,
              TARGET_MAX_Y
            );
            return true;
          }
        }
        return false;
      };

      let pointerDownXY = {
        x: 0,
        y: 0,
        time: 0,
        onCanvas: false,
        pointerId: -1,
        hadMultiTouch: false,
        wasDetached: false,
      };

      const onPointerDown = (e: PointerEvent) => {
        markActive();
        activePointers.add(e.pointerId);
        activePointerCoords.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (refs.insideKaabaRef.current) {
          const ics = refs.interiorCamStateRef.current;
          if (activePointerCoords.size === 1) {
            ics.looking = true;
            ics.lookPointerId = e.pointerId;
            ics.lastX = e.clientX;
            ics.lastY = e.clientY;
          } else if (activePointerCoords.size === 2) {
            ics.looking = false;
            ics.lookPointerId = null;
            const pts = Array.from(activePointerCoords.values());
            pinchPrevDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          }
          pointerDownXY = {
            x: e.clientX,
            y: e.clientY,
            time: performance.now(),
            onCanvas: true,
            pointerId: e.pointerId,
            hadMultiTouch: activePointers.size > 1,
            wasDetached: false,
          };
          return;
        }

        if (activePointers.size > 1) {
          pointerDownXY.hadMultiTouch = true;
          refs.tourCamDetachedRef.current = true;
          refs.tourFollowCamRef.current = false;
          refs.tourFollowTrackRef.current.active = false;
          if (activePointerCoords.size === 2 && refs.modeRef.current === 'orbit') {
            const pts = Array.from(activePointerCoords.values());
            const p0 = pts[0];
            const p1 = pts[1];
            pinchPrevDist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
            pinchTargetSteerPulse = 0;
            zoomInPushPulse = 0;
            isZoomingInInput = false;
            isZoomingOutInput = false;
            const midX = (p0.x + p1.x) * 0.5;
            const midY = (p0.y + p1.y) * 0.5;
            pinchFocusActive = raycastPinchPointToTarget(midX, midY);
          }
          return;
        }
        pointerDownXY = {
          x: e.clientX,
          y: e.clientY,
          time: performance.now(),
          onCanvas: true,
          pointerId: e.pointerId,
          hadMultiTouch: false,
          wasDetached: refs.tourCamDetachedRef.current,
        };
        if (refs.modeRef.current === 'walk') {
          refs.camAnimRef.current.active = false;
          refs.walkStateRef.current.looking = true;
          refs.walkStateRef.current.lookPointerId = e.pointerId;
          refs.walkStateRef.current.lastPointerX = e.clientX;
          refs.walkStateRef.current.lastPointerY = e.clientY;
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        if (
          activePointers.size > 0 ||
          refs.walkStateRef.current.looking ||
          refs.interiorCamStateRef.current.looking
        ) {
          markActive();
        }
        if (activePointerCoords.has(e.pointerId)) {
          activePointerCoords.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }

        if (refs.insideKaabaRef.current) {
          const ics = refs.interiorCamStateRef.current;
          if (activePointerCoords.size === 2) {
            const pts = Array.from(activePointerCoords.values());
            const curDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
            if (pinchPrevDist > 0) {
              const deltaDist = curDist - pinchPrevDist;
              ics.targetFov = THREE.MathUtils.clamp(
                ics.targetFov - deltaDist * 0.14,
                KAABA_INTERIOR_MIN_FOV,
                KAABA_INTERIOR_MAX_FOV
              );
            }
            pinchPrevDist = curDist;
          } else if (
            activePointerCoords.size === 1 &&
            ics.looking &&
            ics.lookPointerId === e.pointerId
          ) {
            const dx = e.clientX - ics.lastX;
            const dy = e.clientY - ics.lastY;
            ics.lastX = e.clientX;
            ics.lastY = e.clientY;
            ics.targetYaw -= dx * 0.0048;
            ics.targetPitch = THREE.MathUtils.clamp(
              ics.targetPitch - dy * 0.0042,
              -1.42,
              1.42
            );
          }
          return;
        }

        if (activePointerCoords.size === 2 && refs.modeRef.current === 'orbit') {
          const pts = Array.from(activePointerCoords.values());
          const p0 = pts[0];
          const p1 = pts[1];
          const curDist = Math.hypot(p1.x - p0.x, p1.y - p0.y);
          if (pinchPrevDist > 0) {
            const deltaDist = curDist - pinchPrevDist;
            const normScale = Math.max(
              110,
              Math.min(
                container.clientWidth || 360,
                container.clientHeight || 640
              ) * 0.28
            );
            if (deltaDist > 0.35) {
              const gain = deltaDist / normScale;
              pinchTargetSteerPulse = Math.min(1.5, pinchTargetSteerPulse + gain);
              zoomInPushPulse = Math.min(1.5, zoomInPushPulse + gain);
              isZoomingInInput = true;
              isZoomingOutInput = false;
            } else if (deltaDist < -0.5) {
              pinchTargetSteerPulse = 0;
              zoomInPushPulse = 0;
              pinchFocusActive = false;
              isZoomingInInput = false;
              isZoomingOutInput = true;
            }
          }
          pinchPrevDist = curDist;
        }
        if (pointerDownXY.onCanvas && e.pointerId === pointerDownXY.pointerId) {
          if (
            Math.hypot(e.clientX - pointerDownXY.x, e.clientY - pointerDownXY.y) >=
            10
          ) {
            refs.tourCamDetachedRef.current = true;
            refs.tourFollowTrackRef.current.active = false;
          }
        }
        if (
          refs.modeRef.current === 'walk' &&
          refs.walkStateRef.current.looking &&
          refs.walkStateRef.current.lookPointerId === e.pointerId
        ) {
          const dx = e.clientX - refs.walkStateRef.current.lastPointerX;
          const dy = e.clientY - refs.walkStateRef.current.lastPointerY;
          refs.walkStateRef.current.lastPointerX = e.clientX;
          refs.walkStateRef.current.lastPointerY = e.clientY;
          refs.walkStateRef.current.yaw -= dx * 0.0045;
          refs.walkStateRef.current.pitch = THREE.MathUtils.clamp(
            refs.walkStateRef.current.pitch - dy * 0.0038,
            -0.95,
            1.05
          );
        }
      };

      const onPointerCancel = (e: PointerEvent) => {
        activePointers.delete(e.pointerId);
        activePointerCoords.delete(e.pointerId);
        if (refs.interiorCamStateRef.current.lookPointerId === e.pointerId) {
          refs.interiorCamStateRef.current.looking = false;
          refs.interiorCamStateRef.current.lookPointerId = null;
        }
        if (activePointerCoords.size < 2) {
          pinchPrevDist = 0;
          pinchFocusActive = false;
          isZoomingInInput = false;
          isZoomingOutInput = false;
        }
        if (refs.walkStateRef.current.lookPointerId === e.pointerId) {
          refs.walkStateRef.current.looking = false;
          refs.walkStateRef.current.lookPointerId = null;
        }
        if (e.pointerId === pointerDownXY.pointerId) {
          pointerDownXY.onCanvas = false;
        }
      };

      const onWheel = (e: WheelEvent) => {
        markActive();
        if (refs.insideKaabaRef.current) {
          const ics = refs.interiorCamStateRef.current;
          ics.targetFov = THREE.MathUtils.clamp(
            ics.targetFov + e.deltaY * 0.035,
            KAABA_INTERIOR_MIN_FOV,
            KAABA_INTERIOR_MAX_FOV
          );
          return;
        }
        refs.tourCamDetachedRef.current = true;
        refs.tourFollowCamRef.current = false;
        refs.tourFollowTrackRef.current.active = false;
        if (refs.modeRef.current === 'orbit') {
          if (e.deltaY < 0) {
            if (!pinchFocusActive) {
              pinchFocusActive = raycastPinchPointToTarget(e.clientX, e.clientY);
            }
            const wheelGain = Math.min(0.45, Math.abs(e.deltaY) / 360);
            pinchTargetSteerPulse = Math.min(1.2, pinchTargetSteerPulse + wheelGain);
            zoomInPushPulse = Math.min(1.2, zoomInPushPulse + wheelGain);
            isZoomingInInput = true;
            isZoomingOutInput = false;
          } else if (e.deltaY > 0) {
            pinchTargetSteerPulse = 0;
            zoomInPushPulse = 0;
            pinchFocusActive = false;
            isZoomingInInput = false;
            isZoomingOutInput = true;
          }
        }
      };

      const onPointerUp = (e: PointerEvent) => {
        activePointers.delete(e.pointerId);
        activePointerCoords.delete(e.pointerId);
        if (refs.interiorCamStateRef.current.lookPointerId === e.pointerId) {
          refs.interiorCamStateRef.current.looking = false;
          refs.interiorCamStateRef.current.lookPointerId = null;
        }
        if (activePointerCoords.size < 2) {
          pinchPrevDist = 0;
          pinchFocusActive = false;
          isZoomingInInput = false;
          isZoomingOutInput = false;
        }
        if (refs.walkStateRef.current.lookPointerId === e.pointerId) {
          refs.walkStateRef.current.looking = false;
          refs.walkStateRef.current.lookPointerId = null;
        }
        if (!pointerDownXY.onCanvas || e.pointerId !== pointerDownXY.pointerId) return;
        pointerDownXY.onCanvas = false;
        if (pointerDownXY.hadMultiTouch) return;
        if (refs.insideKaabaRef.current) return;

        const dist = Math.hypot(
          e.clientX - pointerDownXY.x,
          e.clientY - pointerDownXY.y
        );
        const dt = performance.now() - pointerDownXY.time;
        if (dist >= 10 || dt >= 350) {
          refs.tourCamDetachedRef.current = true;
          return;
        }

        if (refs.dockTabRef.current === 'tour') {
          if (refs.tourFadeRef.current.phase !== 'none') return;
          if (refs.tourPhaseRef.current === 'active') {
            const isTourCompleted =
              refs.activeTourIdxRef.current >= UMRAH_3D_TOUR_STOPS.length - 1 &&
              refs.tourProgressRef.current >= 0.99;

            if (isTourCompleted) {
              if (refs.onCloseRef.current) {
                e.preventDefault();
                e.stopPropagation();
                refs.triggerSafeCloseRef.current(true);
              } else if (pointerDownXY.wasDetached) {
                if (refs.modeRef.current !== 'orbit') setters.setMode('orbit');
                refs.camAnimRef.current.active = false;
                refs.tourCamDetachedRef.current = false;
                refs.tourFollowCamRef.current = true;
              } else {
                callbacksRef.current.handleTourStop(0, true);
              }
            } else if (refs.tourPlayingRef.current && !pointerDownXY.wasDetached) {
              refs.tourPlayingRef.current = false;
              setters.setTourPlaying(false);
              setters.setTourProgress(
                THREE.MathUtils.clamp(refs.tourProgressRef.current, 0, 1)
              );
              refs.tourFollowCamRef.current = false;
              refs.tourDockVisibleRef.current = true;
              setters.setTourDockVisible(true);
              setters.setDockExpanded(true);
            } else {
              if (refs.modeRef.current !== 'orbit') setters.setMode('orbit');
              refs.camAnimRef.current.active = false;
              refs.tourCamDetachedRef.current = false;
              refs.tourFollowCamRef.current = true;
              refs.tourDockVisibleRef.current = false;
              setters.setTourDockVisible(false);
              refs.tourPlayingRef.current = true;
              setters.setTourPlaying(true);
            }
          }
          return;
        }

        if (
          refs.dockTabRef.current === 'gates' &&
          refs.gateRouteOriginRef.current &&
          refs.selectedGateRef.current
        ) {
          if (refs.gateRouteFinishedRef.current) {
            if (pointerDownXY.wasDetached) {
              if (refs.modeRef.current !== 'orbit') setters.setMode('orbit');
              refs.camAnimRef.current.active = false;
              refs.tourCamDetachedRef.current = false;
              refs.tourFollowCamRef.current = true;
            }
            setters.setDockExpanded(true);
          } else if (
            refs.gateRoutePlayingRef.current &&
            !pointerDownXY.wasDetached
          ) {
            refs.gateRoutePlayingRef.current = false;
            setters.setGateRoutePlaying(false);
            refs.tourFollowCamRef.current = false;
            setters.setDockExpanded(true);
          } else {
            if (refs.modeRef.current !== 'orbit') setters.setMode('orbit');
            refs.camAnimRef.current.active = false;
            refs.tourCamDetachedRef.current = false;
            refs.tourFollowCamRef.current = true;
            refs.gateRoutePlayingRef.current = true;
            setters.setGateRoutePlaying(true);
            setters.setDockExpanded(false);
          }
          return;
        }

        if (!refs.dockExpandedRef.current) {
          refs.dockExpandedRef.current = true;
          setters.setDockExpanded(true);
          return;
        }

        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(handles.gateHitboxes, false);
        if (hits.length > 0) {
          const gateId = hits[0].object.userData?.gateId;
          const gate = HARAM_GATES.find((g) => g.id === gateId);
          if (gate) {
            callbacksRef.current.handleSelectGate(gate, false);
            return;
          }
        }

        refs.dockExpandedRef.current = false;
        setters.setDockExpanded(false);
      };

      const onKeyDown = (e: KeyboardEvent) => {
        markActive();
        refs.walkStateRef.current.keys[e.code] = true;
      };
      const onKeyUp = (e: KeyboardEvent) => {
        refs.walkStateRef.current.keys[e.code] = false;
      };

      const onContextLost = (e: Event) => {
        e.preventDefault();
        setters.setWebglError(true);
      };
      const onContextRestored = () => {
        markActive();
        setters.setWebglError(false);
      };

      const domEl = renderer.domElement;
      domEl.addEventListener('pointerdown', onPointerDown);
      domEl.addEventListener('wheel', onWheel, { passive: true });
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);
      window.addEventListener('pointercancel', onPointerCancel);
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      domEl.addEventListener('webglcontextlost', onContextLost);
      domEl.addEventListener('webglcontextrestored', onContextRestored);

      const onResize = () => {
        if (!container) return;
        markActive();
        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(
          getCappedPixelRatio(qualityCtrl.state.maxPixelRatio, isSoftwareGl)
        );
        renderer.setSize(w, h);
      };
      const ro =
        typeof ResizeObserver !== 'undefined'
          ? new ResizeObserver(onResize)
          : null;
      ro?.observe(container);
      window.addEventListener('resize', onResize);

      const clockStartMs = performance.now();
      let clockPrevMs = clockStartMs;
      const clock = {
        getDelta: () => {
          const now = performance.now();
          const dt = (now - clockPrevMs) * 0.001;
          clockPrevMs = now;
          return dt;
        },
        getElapsedTime: () => (performance.now() - clockStartMs) * 0.001,
      };
      let frameId = 0;
      let disposed = false;
      let markedReady = false;
      let lastPinUpdate = 0;
      let lastPinCamX = Number.NaN;
      let lastPinCamY = Number.NaN;
      let lastPinCamZ = Number.NaN;
      let lastPinQx = Number.NaN;
      let lastPinQy = Number.NaN;
      let lastPinQz = Number.NaN;
      let lastPinQw = Number.NaN;
      let lastPinContextKey = '';
      let lastGateUiSync = 0;

      const commitPins = (nextPins: ProjectedPin[]) => {
        const nextKey = nextPins.map((p) => `${p.id}:${p.label}`).join('|');
        if (nextKey === refs.lastPinsKeyRef.current) {
          for (let i = 0; i < nextPins.length; i++) {
            const p = nextPins[i];
            const el = refs.pinElsRef.current[p.id];
            if (el) {
              el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
            }
          }
        } else {
          refs.lastPinsKeyRef.current = nextKey;
          setters.setPins(nextPins);
        }
      };

      const projectLabels = (nowMs: number) => {
        if (nowMs - lastPinUpdate < 75) return;
        lastPinUpdate = nowMs;

        const isTourTab = refs.dockTabRef.current === 'tour';

        if (!refs.insideKaabaRef.current && !refs.showLabelsRef.current && !isTourTab) {
          if (refs.lastPinsKeyRef.current !== '') {
            refs.lastPinsKeyRef.current = '';
            setters.setPins([]);
          }
          lastPinContextKey = 'hidden';
          return;
        }

        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        const pinContextKey = `${refs.insideKaabaRef.current ? 1 : 0}|${camera.fov.toFixed(1)}|${refs.dockTabRef.current}|${refs.tourPhaseRef.current}|${refs.activeTourIdxRef.current}|${refs.selectedTourOriginRef.current?.landmarkId || ''}|${refs.selectedGateRef.current?.id || ''}|${refs.gateRouteOriginRef.current?.landmarkId || ''}|${refs.showLabelsRef.current ? 1 : 0}|${w}x${h}`;
        const camStatic =
          pinContextKey === lastPinContextKey &&
          Math.abs(camera.position.x - lastPinCamX) < 0.06 &&
          Math.abs(camera.position.y - lastPinCamY) < 0.06 &&
          Math.abs(camera.position.z - lastPinCamZ) < 0.06 &&
          Math.abs(camera.quaternion.x - lastPinQx) < 0.0015 &&
          Math.abs(camera.quaternion.y - lastPinQy) < 0.0015 &&
          Math.abs(camera.quaternion.z - lastPinQz) < 0.0015 &&
          Math.abs(camera.quaternion.w - lastPinQw) < 0.0015;
        if (camStatic) return;

        lastPinContextKey = pinContextKey;
        lastPinCamX = camera.position.x;
        lastPinCamY = camera.position.y;
        lastPinCamZ = camera.position.z;
        lastPinQx = camera.quaternion.x;
        lastPinQy = camera.quaternion.y;
        lastPinQz = camera.quaternion.z;
        lastPinQw = camera.quaternion.w;

        const nextPins: ProjectedPin[] = [];

        if (refs.insideKaabaRef.current) {
          for (let i = 0; i < KAABA_INTERIOR_HOTSPOTS.length; i++) {
            const hs = KAABA_INTERIOR_HOTSPOTS[i];
            _projVec.set(hs.position[0], hs.position[1], hs.position[2]);
            const dist = camera.position.distanceTo(_projVec);
            _projVec.project(camera);
            if (_projVec.z > 1 || _projVec.z < -1) continue;
            const sx = ((_projVec.x + 1) / 2) * w;
            const sy = ((-_projVec.y + 1) / 2) * h;
            if (sx < 28 || sx > w - 28 || sy < 68 || sy > h - 68) continue;
            nextPins.push({
              id: hs.id,
              label: isEn ? hs.titleEn : hs.titleAr,
              x: sx,
              y: sy,
              visible: true,
              kind: 'landmark',
              distance: dist,
            });
          }
          commitPins(nextPins);
          return;
        }

        const isLandmarkActuallyVisible = (lm: HaramLandmarkInfo) => {
          if (EXTERIOR_TOUR_LANDMARK_SET.has(lm.id)) {
            _visTestVec.set(lm.position[0], lm.position[1] + 18, lm.position[2]);
            return handles.isWorldPointVisible(camera.position, _visTestVec, 14.0);
          }
          if (lm.id === 'kaaba') {
            const topVisible = handles.isWorldPointVisible(
              camera.position,
              _visTestVec.set(0, 8.2, 0),
              0.65
            );
            if (topVisible) return true;
            return handles.isWorldPointVisible(
              camera.position,
              _visTestVec.set(0, 5.2, 0),
              4.9
            );
          }
          if (lm.id === 'black-stone') {
            if (camera.position.y < 22) {
              const dx = camera.position.x - lm.position[0];
              const dz = camera.position.z - lm.position[2];
              const len = Math.hypot(dx, dz) || 1;
              if ((dx / len) * 0.653 + (dz / len) * 0.757 <= 0.14) return false;
            }
            _visTestVec.set(3.6, 1.65, 4.1);
            return handles.isWorldPointVisible(camera.position, _visTestVec, 0.35);
          }
          if (lm.id === 'yemeni-corner') {
            if (camera.position.y < 22) {
              const dx = camera.position.x - lm.position[0];
              const dz = camera.position.z - lm.position[2];
              const len = Math.hypot(dx, dz) || 1;
              if ((dx / len) * -0.653 + (dz / len) * 0.757 <= 0.14) return false;
            }
            _visTestVec.set(-3.6, 1.65, 4.1);
            return handles.isWorldPointVisible(camera.position, _visTestVec, 0.35);
          }
          if (lm.id === 'multazam-door') {
            if (camera.position.y < 22) {
              const dx = camera.position.x - lm.position[0];
              const dz = camera.position.z - lm.position[2];
              const len = Math.hypot(dx, dz) || 1;
              if (dx / len <= 0.15) return false;
            }
            _visTestVec.set(3.65, 2.8, 1.3);
            return handles.isWorldPointVisible(camera.position, _visTestVec, 0.35);
          }
          if (lm.id === 'hijr-ismail') {
            _visTestVec.set(0, 1.75, -7.2);
            return handles.isWorldPointVisible(camera.position, _visTestVec, 0.45);
          }
          if (lm.id === 'maqam-ibrahim') {
            _visTestVec.set(
              HARAM_DIMENSIONS.maqamX,
              2.25,
              HARAM_DIMENSIONS.maqamZ
            );
            return handles.isWorldPointVisible(camera.position, _visTestVec, 0.9);
          }
          if (lm.id === 'zamzam') {
            _visTestVec.set(15.5, 1.5, 7.5);
            return handles.isWorldPointVisible(camera.position, _visTestVec, 0.6);
          }
          if (lm.id === 'safa-mount') {
            _visTestVec.set(HARAM_DIMENSIONS.masaX, 4.2, MASA_SUMMIT_STAND_Z);
            return handles.isWorldPointVisible(camera.position, _visTestVec, 0.6);
          }
          if (lm.id === 'marwah-mount') {
            _visTestVec.set(HARAM_DIMENSIONS.masaX, 4.2, -MASA_SUMMIT_STAND_Z);
            return handles.isWorldPointVisible(camera.position, _visTestVec, 0.6);
          }
          _visTestVec.set(lm.position[0], lm.position[1] + 2.2, lm.position[2]);
          return handles.isWorldPointVisible(camera.position, _visTestVec, 0.8);
        };

        if (isTourTab) {
          if (refs.tourPhaseRef.current === 'choose-landmark') {
            commitPins(nextPins);
            return;
          }

          const origin =
            refs.selectedTourOriginRef.current || TOUR_EXTERIOR_ORIGINS[0];
          const activeStop =
            UMRAH_3D_TOUR_STOPS[refs.activeTourIdxRef.current] ||
            UMRAH_3D_TOUR_STOPS[0];
          const isArrival = activeStop.ritualMode === 'arrival';
          const allowedSet = !isArrival
            ? TOUR_RITUAL_LANDMARK_SETS[activeStop.ritualMode]
            : undefined;

          for (let i = 0; i < HARAM_LANDMARKS.length; i++) {
            const lm = HARAM_LANDMARKS[i];
            if (
              isArrival
                ? lm.id !== origin.landmarkId
                : !allowedSet || !allowedSet.has(lm.id)
            )
              continue;
            if (EXTERIOR_TOUR_LANDMARK_SET.has(lm.id)) continue;
            _projVec.set(
              lm.position[0],
              lm.position[1] + getLandmarkPinYOffset(lm),
              lm.position[2]
            );
            const dist = camera.position.distanceTo(_projVec);
            if (dist > 320) continue;
            if (!isLandmarkActuallyVisible(lm)) continue;
            _projVec.project(camera);
            if (_projVec.z > 1 || _projVec.z < -1) continue;
            const sx = ((_projVec.x + 1) / 2) * w;
            const sy = ((-_projVec.y + 1) / 2) * h;
            if (sx < 24 || sx > w - 24 || sy < 58 || sy > h - 140) continue;
            nextPins.push({
              id: lm.id,
              label: isEn ? lm.nameEn : lm.nameAr,
              x: sx,
              y: sy,
              visible: true,
              kind: 'landmark',
              distance: dist,
            });
          }

          commitPins(nextPins);
          return;
        }

        if (
          refs.dockTabRef.current === 'gates' &&
          refs.gateRouteOriginRef.current &&
          refs.selectedGateRef.current
        ) {
          commitPins(nextPins);
          return;
        }

        if (refs.dockTabRef.current === 'gates' && refs.selectedGateRef.current) {
          commitPins(nextPins);
          return;
        }

        for (let i = 0; i < HARAM_LANDMARKS.length; i++) {
          const lm = HARAM_LANDMARKS[i];
          if (!EXPLORE_LANDMARK_SET.has(lm.id)) continue;
          const isExteriorTower = EXTERIOR_TOUR_LANDMARK_SET.has(lm.id);
          _projVec.set(
            lm.position[0],
            lm.position[1] + getLandmarkPinYOffset(lm),
            lm.position[2]
          );
          const dist = camera.position.distanceTo(_projVec);
          if (dist > (isExteriorTower ? 650 : 230)) continue;
          if (!isLandmarkActuallyVisible(lm)) continue;
          _projVec.project(camera);
          if (_projVec.z > 1 || _projVec.z < -1) continue;
          const sx = ((_projVec.x + 1) / 2) * w;
          const sy = ((-_projVec.y + 1) / 2) * h;
          if (sx < 24 || sx > w - 24 || sy < 58 || sy > h - 140) continue;
          nextPins.push({
            id: lm.id,
            label: isEn ? lm.nameEn : lm.nameAr,
            x: sx,
            y: sy,
            visible: true,
            kind: 'landmark',
            distance: dist,
          });
        }

        commitPins(nextPins);
      };

      const afterDraw = (cb: () => void) => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      };

      let pendingDelta = 0;
      let lastDrawMs = 0;
      const _projScreenMatrix = new THREE.Matrix4();
      const _frustum = new THREE.Frustum();

      const _tourHeroState: TourHeroState = {
        visible: false,
        x: 0,
        y: 0,
        z: 0,
        yaw: 0,
        walking: false,
        praying: false,
        prayPhase: 0,
        raisingHands: false,
        pointingRightHand: false,
        harwalah: false,
        idtiba: false,
        hairShort: false,
        trimmingHair: false,
        wearingRegularClothes: false,
        barefoot: undefined,
        maleOutfit: undefined,
        maleHeadgear: undefined,
        footwear: undefined,
        characterType: refs.heroCharacterRef.current as HeroCharacterType,
        walkSpeedScale: 1,
      };

      const tourChoreographer = createHaramTourFrameUpdater(
        refs,
        setters,
        _tourHeroState
      );

      const tick = () => {
        if (disposed) return;
        const frameDt = Math.min(clock.getDelta(), 0.08);
        pendingDelta += frameDt;
        const nowMs = performance.now();

        const isTourTabNow = refs.dockTabRef.current === 'tour';
        const isTourPlayingNow =
          isTourTabNow &&
          refs.tourPhaseRef.current === 'active' &&
          refs.tourPlayingRef.current;
        const isGatePlayingNow =
          refs.dockTabRef.current === 'gates' && refs.gateRoutePlayingRef.current;
        const wsCheck = refs.walkStateRef.current;
        const isWalkingNow =
          refs.modeRef.current === 'walk' &&
          (Math.abs(wsCheck.joyX) > 0.03 ||
            Math.abs(wsCheck.joyY) > 0.03 ||
            wsCheck.looking ||
            Boolean(
              wsCheck.keys['KeyW'] ||
                wsCheck.keys['KeyS'] ||
                wsCheck.keys['KeyA'] ||
                wsCheck.keys['KeyD'] ||
                wsCheck.keys['ArrowUp'] ||
                wsCheck.keys['ArrowDown'] ||
                wsCheck.keys['ArrowLeft'] ||
                wsCheck.keys['ArrowRight']
            ));
        const icsCheck = refs.interiorCamStateRef.current;
        const isInteriorSettling =
          refs.insideKaabaRef.current &&
          (icsCheck.looking ||
            Math.abs(icsCheck.targetYaw - icsCheck.yaw) > 0.0008 ||
            Math.abs(icsCheck.targetPitch - icsCheck.pitch) > 0.0008 ||
            Math.abs(icsCheck.targetFov - icsCheck.fov) > 0.01);
        const liveCongSnap = handles.makkahLivePrayer.getSnapshot();
        const isLiveCongAnimating = Boolean(
          liveCongSnap.active &&
            !(liveCongSnap.isPreview && liveCongSnap.previewPaused) &&
            !liveCongSnap.isStaticHold
        );
        const isIdlePaused =
          !isSoftwareGl &&
          !refs.kaabaFadeRef.current.active &&
          refs.tourFadeRef.current.phase === 'none' &&
          !isInteriorSettling &&
          !isTourPlayingNow &&
          !isGatePlayingNow &&
          !refs.camAnimRef.current.active &&
          !isWalkingNow &&
          !isLiveCongAnimating &&
          activePointers.size === 0 &&
          nowMs - lastInteractionMs > 650;

        const fpsCap = qualityCtrl.state.targetFpsCap;
        const minIntervalMs = isIdlePaused
          ? 95
          : fpsCap < 58
            ? Math.max(0, Math.floor(1000 / fpsCap) - 2)
            : 0;

        if (minIntervalMs > 0 && lastDrawMs > 0 && nowMs - lastDrawMs < minIntervalMs) {
          if (isSoftwareGl) frameId = window.setTimeout(tick, 16);
          else frameId = requestAnimationFrame(tick);
          return;
        }

        const delta = Math.min(pendingDelta, 0.12);
        pendingDelta = 0;
        lastDrawMs = nowMs;

        if (!isIdlePaused && qualityCtrl.recordFrame(delta)) {
          syncRendererQuality();
        }
        const elapsed = clock.getElapsedTime();
        let activeLapTimeFrac = 0;

        const isTourTab = refs.dockTabRef.current === 'tour';
        let heroTakbirThisFrame = false;

        if (isTourTab) {
          const tourRes = tourChoreographer.updateFrame({
            container,
            camera,
            controls,
            handles,
            qualityCtrl,
            frustum: _frustum,
            projScreenMatrix: _projScreenMatrix,
            delta,
            elapsed,
            nowMs,
          });
          heroTakbirThisFrame = tourRes.heroTakbirThisFrame;
          activeLapTimeFrac = tourRes.activeLapTimeFrac;
        } else if (
          refs.dockTabRef.current === 'gates' &&
          refs.gateRouteOriginRef.current &&
          refs.selectedGateRef.current
        ) {
          handles.setZamzamToSafaPath(false);
          handles.setRitualOverlay('none', 0, 0);

          const destGate = refs.selectedGateRef.current;
          if (
            refs.gateRoutePlayingRef.current &&
            !refs.gateRouteFinishedRef.current
          ) {
            refs.gateRouteProgressRef.current +=
              delta / Math.max(4, refs.gateRouteDurationRef.current);
            if (refs.gateRouteProgressRef.current >= 1) {
              refs.gateRouteProgressRef.current = 1;
              refs.gateRoutePlayingRef.current = false;
              refs.gateRouteFinishedRef.current = true;
              setters.setGateRouteProgress(1);
              setters.setGateRoutePlaying(false);
              setters.setGateRouteFinished(true);
              setters.setDockExpanded(true);
            }
          }

          const gp = THREE.MathUtils.clamp(refs.gateRouteProgressRef.current, 0, 1);
          const hasCurve = handles.sampleLandmarkToGatePoint(gp, _heroPos);
          if (hasCurve) {
            handles.resolveWalkCollision(_heroPos.x, _heroPos.z, 0.72, _heroPos);
            if (gp >= 0.98) {
              _heroNext.set(
                destGate.position[0],
                _heroPos.y,
                destGate.position[2]
              );
            } else {
              handles.sampleLandmarkToGatePoint(
                Math.min(1, gp + 0.025),
                _heroNext
              );
            }
            const dirX = _heroNext.x - _heroPos.x;
            const dirZ = _heroNext.z - _heroPos.z;
            const dirLen = Math.hypot(dirX, dirZ) || 1;
            const heroYaw = Math.atan2(dirX, dirZ);

            _tourHeroState.visible = true;
            _tourHeroState.x = _heroPos.x;
            _tourHeroState.y = 0.22;
            _tourHeroState.z = _heroPos.z;
            _tourHeroState.yaw = heroYaw;
            _tourHeroState.walking =
              refs.gateRoutePlayingRef.current &&
              !refs.gateRouteFinishedRef.current;
            _tourHeroState.praying = false;
            _tourHeroState.prayPhase = 0;
            _tourHeroState.raisingHands = false;
            _tourHeroState.pointingRightHand = false;
            _tourHeroState.drinking = false;
            _tourHeroState.harwalah = false;
            _tourHeroState.idtiba = false;
            _tourHeroState.hairShort = false;
            _tourHeroState.trimmingHair = false;
            _tourHeroState.wearingRegularClothes = false;
            _tourHeroState.barefoot = undefined;
            _tourHeroState.maleOutfit = undefined;
            _tourHeroState.maleHeadgear = undefined;
            _tourHeroState.footwear = undefined;
            _tourHeroState.characterType = refs.heroCharacterRef.current;
            _tourHeroState.walkSpeedScale = 1;
            handles.setTourHeroState(_tourHeroState);

            if (refs.tourFollowCamRef.current && refs.modeRef.current === 'orbit') {
              const insideExp =
                Math.abs(_heroPos.x) < 56 &&
                _heroPos.z < -60 &&
                _heroPos.z > -115;
              const camDist = insideExp ? 14 : 24;
              const camH = insideExp ? 7.2 : 14.5;
              const ux = dirX / dirLen;
              const uz = dirZ / dirLen;

              _tourCamPos.set(
                _heroPos.x - ux * camDist,
                camH,
                _heroPos.z - uz * camDist
              );
              const gateFocus = THREE.MathUtils.smoothstep(gp, 0.82, 1.0);
              _tourCamTarget.set(
                THREE.MathUtils.lerp(
                  _heroPos.x + ux * 10,
                  destGate.position[0],
                  gateFocus
                ),
                THREE.MathUtils.lerp(2.6, 5.2, gateFocus),
                THREE.MathUtils.lerp(
                  _heroPos.z + uz * 10,
                  destGate.position[2],
                  gateFocus
                )
              );

              _heroFocusVec.set(_heroPos.x, 1.55, _heroPos.z);

              const followLambda = 4.6;
              camera.position.x = THREE.MathUtils.damp(
                camera.position.x,
                _tourCamPos.x,
                followLambda,
                delta
              );
              camera.position.y = THREE.MathUtils.damp(
                camera.position.y,
                _tourCamPos.y,
                followLambda,
                delta
              );
              camera.position.z = THREE.MathUtils.damp(
                camera.position.z,
                _tourCamPos.z,
                followLambda,
                delta
              );
              handles.resolveTourCameraOcclusion(
                _heroFocusVec,
                camera.position,
                camera.position,
                3.8,
                _tourCamPos
              );

              controls.target.x = THREE.MathUtils.damp(
                controls.target.x,
                _tourCamTarget.x,
                followLambda,
                delta
              );
              controls.target.y = THREE.MathUtils.damp(
                controls.target.y,
                _tourCamTarget.y,
                followLambda,
                delta
              );
              controls.target.z = THREE.MathUtils.damp(
                controls.target.z,
                _tourCamTarget.z,
                followLambda,
                delta
              );
            }
          }

          if (nowMs - lastGateUiSync > 90) {
            lastGateUiSync = nowMs;
            setters.setGateRouteProgress(gp);
          }
          tourChoreographer.onIdleOrNonTour();
        } else {
          handles.setZamzamToSafaPath(false);
          handles.setRoofCutaway(refs.roofCutawayRef.current);
          _tourHeroState.visible = false;
          _tourHeroState.x = 0;
          _tourHeroState.y = 0;
          _tourHeroState.z = 0;
          _tourHeroState.yaw = 0;
          _tourHeroState.walking = false;
          _tourHeroState.praying = false;
          _tourHeroState.prayPhase = 0;
          _tourHeroState.raisingHands = false;
          _tourHeroState.pointingRightHand = false;
          _tourHeroState.drinking = false;
          _tourHeroState.harwalah = false;
          _tourHeroState.idtiba = false;
          _tourHeroState.hairShort = false;
          _tourHeroState.trimmingHair = false;
          _tourHeroState.wearingRegularClothes = false;
          _tourHeroState.barefoot = undefined;
          _tourHeroState.maleOutfit = undefined;
          _tourHeroState.maleHeadgear = undefined;
          _tourHeroState.footwear = undefined;
          _tourHeroState.characterType = refs.heroCharacterRef.current;
          _tourHeroState.walkSpeedScale = 1;
          handles.setTourHeroState(_tourHeroState);
          tourChoreographer.onIdleOrNonTour();
          handles.setRitualOverlay('none', 0, 0);
        }

        if (refs.kaabaFadeRef.current.active) {
          const kf = refs.kaabaFadeRef.current;
          kf.elapsed += delta;
          const FADE_IN_END = 0.24;
          const HOLD_END = 0.30;
          const FADE_OUT_END = 0.56;

          if (kf.elapsed >= FADE_IN_END && !kf.swapped) {
            kf.swapped = true;
            const ics = refs.interiorCamStateRef.current;
            if (kf.mode === 'enter') {
              ics.savedCamPos.copy(camera.position);
              ics.savedTarget.copy(controls.target);
              ics.savedMode = refs.modeRef.current;
              controls.enabled = false;
              refs.camAnimRef.current.active = false;

              handles.setKaabaInteriorMode(true, scene);

              camera.position.copy(KAABA_INTERIOR_CAM_POS);
              const lookDx = -0.65 - KAABA_INTERIOR_CAM_POS.x;
              const lookDy = 2.65 - KAABA_INTERIOR_CAM_POS.y;
              const lookDz = -1.15 - KAABA_INTERIOR_CAM_POS.z;
              const initYaw = Math.atan2(-lookDx, -lookDz);
              const initPitch = Math.atan2(lookDy, Math.hypot(lookDx, lookDz));
              ics.yaw = initYaw;
              ics.targetYaw = initYaw;
              ics.pitch = initPitch;
              ics.targetPitch = initPitch;
              ics.fov = KAABA_INTERIOR_DEFAULT_FOV;
              ics.targetFov = KAABA_INTERIOR_DEFAULT_FOV;
              ics.looking = false;
              ics.lookPointerId = null;

              camera.rotation.order = 'YXZ';
              camera.rotation.set(ics.pitch, ics.yaw, 0, 'YXZ');
              camera.fov = KAABA_INTERIOR_DEFAULT_FOV;
              camera.updateProjectionMatrix();

              refs.insideKaabaRef.current = true;
              setters.setInsideKaaba(true);
              setters.setSelectedInteriorHotspot(null);
              setters.setSelectedGate(null);
              setters.setSelectedLandmark(null);
              lastPinContextKey = '';
            } else {
              handles.setKaabaInteriorMode(false, scene);
              camera.rotation.order = 'XYZ';
              camera.fov = 54;
              camera.updateProjectionMatrix();

              if (Math.hypot(ics.savedCamPos.x, ics.savedCamPos.z) < 6.5) {
                camera.position.set(21, 14, 22);
                controls.target.set(0, 3.8, 0);
              } else {
                camera.position.copy(ics.savedCamPos);
                controls.target.copy(ics.savedTarget);
              }
              if (refs.modeRef.current !== 'orbit') {
                refs.modeRef.current = 'orbit';
                setters.setMode('orbit');
              }
              controls.enabled = true;
              controls.update();

              refs.insideKaabaRef.current = false;
              setters.setInsideKaaba(false);
              setters.setSelectedInteriorHotspot(null);
              setters.setSelectedLandmark(null);
              setters.setSelectedGate(null);
              lastPinContextKey = '';
            }
          }

          const fadeAlpha =
            kf.elapsed < FADE_IN_END
              ? THREE.MathUtils.smoothstep(kf.elapsed, 0, FADE_IN_END)
              : kf.elapsed <= HOLD_END
                ? 1
                : 1 - THREE.MathUtils.smoothstep(kf.elapsed, HOLD_END, FADE_OUT_END);

          if (refs.fadeOverlayRef.current) {
            refs.fadeOverlayRef.current.style.opacity = THREE.MathUtils.clamp(
              fadeAlpha,
              0,
              1
            ).toFixed(3);
            refs.fadeOverlayRef.current.style.display =
              fadeAlpha > 0.005 ? 'block' : 'none';
          }

          if (kf.elapsed >= FADE_OUT_END) {
            kf.active = false;
            if (refs.fadeOverlayRef.current) {
              refs.fadeOverlayRef.current.style.opacity = '0';
              refs.fadeOverlayRef.current.style.display = 'none';
            }
          }
        }

        if (refs.camAnimRef.current.active) {
          const lambda = 6.5;
          camera.position.x = THREE.MathUtils.damp(
            camera.position.x,
            refs.camAnimRef.current.pos.x,
            lambda,
            delta
          );
          camera.position.y = THREE.MathUtils.damp(
            camera.position.y,
            refs.camAnimRef.current.pos.y,
            lambda,
            delta
          );
          camera.position.z = THREE.MathUtils.damp(
            camera.position.z,
            refs.camAnimRef.current.pos.z,
            lambda,
            delta
          );

          controls.target.x = THREE.MathUtils.damp(
            controls.target.x,
            refs.camAnimRef.current.target.x,
            lambda,
            delta
          );
          controls.target.y = THREE.MathUtils.damp(
            controls.target.y,
            refs.camAnimRef.current.target.y,
            lambda,
            delta
          );
          controls.target.z = THREE.MathUtils.damp(
            controls.target.z,
            refs.camAnimRef.current.target.z,
            lambda,
            delta
          );

          if (
            camera.position.distanceTo(refs.camAnimRef.current.pos) < 0.25 &&
            controls.target.distanceTo(refs.camAnimRef.current.target) < 0.25
          ) {
            refs.camAnimRef.current.active = false;
          }
        }

        if (refs.insideKaabaRef.current) {
          controls.enabled = false;
          camera.position.copy(KAABA_INTERIOR_CAM_POS);
          const ics = refs.interiorCamStateRef.current;
          ics.yaw = THREE.MathUtils.damp(ics.yaw, ics.targetYaw, 14, delta);
          ics.pitch = THREE.MathUtils.clamp(
            THREE.MathUtils.damp(ics.pitch, ics.targetPitch, 14, delta),
            -1.42,
            1.42
          );
          camera.rotation.set(ics.pitch, ics.yaw, 0, 'YXZ');
          const prevFov = camera.fov;
          ics.fov = THREE.MathUtils.clamp(
            THREE.MathUtils.damp(ics.fov, ics.targetFov, 12, delta),
            KAABA_INTERIOR_MIN_FOV,
            KAABA_INTERIOR_MAX_FOV
          );
          if (Math.abs(ics.fov - prevFov) > 0.005) {
            camera.fov = ics.fov;
            camera.updateProjectionMatrix();
          }
        } else if (refs.modeRef.current === 'orbit') {
          const isActiveUmrahTour =
            isTourTab && refs.tourPhaseRef.current === 'active';
          const isAutoTourFollow =
            isActiveUmrahTour &&
            refs.tourFollowCamRef.current &&
            !refs.camAnimRef.current.active;
          controls.enablePan = !isActiveUmrahTour;
          controls.minDistance = isActiveUmrahTour ? 2.6 : ORBIT_MIN_DISTANCE;
          controls.maxDistance = ORBIT_MAX_DISTANCE;
          controls.zoomSpeed = ORBIT_ZOOM_SPEED;
          controls.dampingFactor = ORBIT_DAMPING_FACTOR;
          controls.maxPolarAngle = isActiveUmrahTour
            ? Math.PI / 2 - 0.035
            : Math.PI * 0.72;
          controls.touches = {
            ONE: THREE.TOUCH.ROTATE,
            TWO: THREE.TOUCH.DOLLY_PAN,
          };
          controls.enableDamping = !isAutoTourFollow;

          const allowFreeExploreZoom =
            !isActiveUmrahTour && !refs.camAnimRef.current.active;

          if (allowFreeExploreZoom) {
            camera.getWorldDirection(_camForwardVec).normalize();

            if (
              pinchFocusActive &&
              pinchTargetSteerPulse > 0.0005 &&
              !isZoomingOutInput
            ) {
              _pinchToTargetTmp.subVectors(_pinchTargetAnchor, camera.position);
              if (_camForwardVec.dot(_pinchToTargetTmp) > 0.5) {
                const steerAlpha = THREE.MathUtils.clamp(
                  pinchTargetSteerPulse * 0.42,
                  0.02,
                  0.16
                );
                controls.target.lerp(_pinchTargetAnchor, steerAlpha);
              } else {
                pinchFocusActive = false;
              }
            }

            const distToTarget = camera.position.distanceTo(controls.target);
            if (
              distToTarget <= ORBIT_MIN_DISTANCE + 0.35 &&
              zoomInPushPulse > 0.0005 &&
              !isZoomingOutInput
            ) {
              const desiredPush = Math.min(3.0, zoomInPushPulse * 12.0);
              _pushDirVec.copy(_camForwardVec);
              if (
                camera.position.y <= CAM_MIN_FLOOR_Y + 0.05 &&
                _pushDirVec.y < 0
              ) {
                _pushDirVec.y = 0;
                if (_pushDirVec.lengthSq() > 0.04) {
                  _pushDirVec.normalize();
                } else {
                  _pushDirVec.set(0, 0, 0);
                }
              }

              if (_pushDirVec.lengthSq() > 0.5) {
                const frontHitDist = handles.raycastHaramStructure(
                  camera.position,
                  _pushDirVec,
                  0.05,
                  CAM_WALL_CLEARANCE + desiredPush + 0.5
                );
                const maxSafeAdvance =
                  frontHitDist < Infinity
                    ? Math.max(0, frontHitDist - CAM_WALL_CLEARANCE)
                    : desiredPush;
                const allowedPush = Math.min(desiredPush, maxSafeAdvance);

                if (allowedPush > 0.0005) {
                  _pushDeltaVec.copy(_pushDirVec).multiplyScalar(allowedPush);
                  controls.target.add(_pushDeltaVec);
                  camera.position.add(_pushDeltaVec);
                } else {
                  zoomInPushPulse = 0;
                  pinchTargetSteerPulse = 0;
                }
              }
            }

            controls.target.y = THREE.MathUtils.clamp(
              controls.target.y,
              TARGET_MIN_Y,
              TARGET_MAX_Y
            );
          }

          _prevCamPos.copy(camera.position);
          const prevCamDistToTarget = camera.position.distanceTo(controls.target);
          controls.update();

          if (!isAutoTourFollow && !refs.camAnimRef.current.active) {
            camera.getWorldDirection(_camForwardVec).normalize();
            _camMoveVec.subVectors(camera.position, _prevCamPos);
            const forwardTravel = _camMoveVec.dot(_camForwardVec);
            const newCamDistToTarget = camera.position.distanceTo(controls.target);
            const movedCloser = newCamDistToTarget < prevCamDistToTarget - 0.0005;

            if (
              (forwardTravel > 0.0005 || movedCloser || isZoomingInInput) &&
              !isZoomingOutInput
            ) {
              let clampedWall = false;
              if (forwardTravel > 0.0005) {
                const sweptHitDist = handles.raycastHaramStructure(
                  _prevCamPos,
                  _camForwardVec,
                  0.05,
                  forwardTravel + CAM_WALL_CLEARANCE + 0.25
                );
                if (sweptHitDist < Infinity) {
                  const maxAllowedFromPrev = Math.max(
                    0,
                    sweptHitDist - CAM_WALL_CLEARANCE
                  );
                  if (forwardTravel > maxAllowedFromPrev) {
                    const pushBack = forwardTravel - maxAllowedFromPrev;
                    camera.position.addScaledVector(_camForwardVec, -pushBack);
                    clampedWall = true;
                  }
                }
              }

              const nowHitDist = handles.raycastHaramStructure(
                camera.position,
                _camForwardVec,
                0.05,
                CAM_WALL_CLEARANCE
              );
              if (nowHitDist < CAM_WALL_CLEARANCE) {
                const pullBack = CAM_WALL_CLEARANCE - nowHitDist;
                camera.position.addScaledVector(_camForwardVec, -pullBack);
                clampedWall = true;
              }

              if (clampedWall) {
                zoomInPushPulse = 0;
                pinchTargetSteerPulse = 0;
                camera.lookAt(controls.target);
              }
            }

            let heightClamped = false;
            if (camera.position.y < CAM_MIN_FLOOR_Y) {
              camera.position.y = CAM_MIN_FLOOR_Y;
              heightClamped = true;
            }
            if (!isActiveUmrahTour) {
              const clampedTargetY = THREE.MathUtils.clamp(
                controls.target.y,
                TARGET_MIN_Y,
                TARGET_MAX_Y
              );
              if (clampedTargetY !== controls.target.y) {
                controls.target.y = clampedTargetY;
                heightClamped = true;
              }
            }
            if (heightClamped) {
              camera.lookAt(controls.target);
            }

            const decay = Math.exp(-10 * delta);
            pinchTargetSteerPulse *= decay;
            zoomInPushPulse *= decay;
            if (pinchTargetSteerPulse < 0.001) pinchTargetSteerPulse = 0;
            if (zoomInPushPulse < 0.001) zoomInPushPulse = 0;
            if (activePointerCoords.size < 2) {
              isZoomingInInput = false;
              isZoomingOutInput = false;
            }
          }
          handles.setManualWalkPlayer(false, false, 0, 0, 0, 0);
        } else {
          const ws = refs.walkStateRef.current;
          const keyFwd =
            (ws.keys['KeyW'] || ws.keys['ArrowUp'] ? 1 : 0) -
            (ws.keys['KeyS'] || ws.keys['ArrowDown'] ? 1 : 0);
          const keySide =
            (ws.keys['KeyD'] || ws.keys['ArrowRight'] ? 1 : 0) -
            (ws.keys['KeyA'] || ws.keys['ArrowLeft'] ? 1 : 0);

          const moveFwd = THREE.MathUtils.clamp(ws.joyY + keyFwd, -1, 1);
          const moveSide = THREE.MathUtils.clamp(ws.joyX + keySide, -1, 1);

          if (!refs.camAnimRef.current.active) {
            const isMovingWalk =
              Math.abs(moveFwd) > 0.04 || Math.abs(moveSide) > 0.04;
            let walkHeadingYaw = ws.yaw + Math.PI;
            if (isMovingWalk) {
              const speed = 18 * delta;
              _walkForward
                .set(-Math.sin(ws.yaw), 0, -Math.cos(ws.yaw))
                .normalize();
              _walkRight.set(Math.cos(ws.yaw), 0, -Math.sin(ws.yaw)).normalize();

              const rawStepDx =
                (_walkForward.x * moveFwd + _walkRight.x * moveSide) * speed;
              const rawStepDz =
                (_walkForward.z * moveFwd + _walkRight.z * moveSide) * speed;
              const preInMasa =
                camera.position.x >= HARAM_DIMENSIONS.masaX - 14.2 &&
                camera.position.x <= HARAM_DIMENSIONS.masaX + 14.2 &&
                Math.abs(camera.position.z) <= 82.0;
              const preGroundY = preInMasa
                ? getMasaGroundHeightAt(camera.position.x, camera.position.z)
                : 0.15;
              const steered = handles.steerManualWalk(
                camera.position.x,
                preGroundY,
                camera.position.z,
                rawStepDx,
                rawStepDz,
                0.54,
                delta
              );
              const stepDx = steered.dx;
              const stepDz = steered.dz;
              const stepDist = Math.hypot(stepDx, stepDz);
              walkHeadingYaw = Math.atan2(
                stepDist > 1e-4 ? stepDx : rawStepDx,
                stepDist > 1e-4 ? stepDz : rawStepDz
              );
              const subSteps = Math.max(
                1,
                Math.min(6, Math.ceil(stepDist / 0.35))
              );
              let curX = camera.position.x;
              let curZ = camera.position.z;
              for (let s = 0; s < subSteps; s++) {
                const resolved = handles.resolveWalkCollision(
                  curX + stepDx / subSteps,
                  curZ + stepDz / subSteps,
                  0.72,
                  _camOffsetVec
                );
                curX = resolved.x;
                curZ = resolved.z;
              }
              camera.position.x = curX;
              camera.position.z = curZ;
            }
            const inMasaWalk =
              camera.position.x >= HARAM_DIMENSIONS.masaX - 14.2 &&
              camera.position.x <= HARAM_DIMENSIONS.masaX + 14.2 &&
              Math.abs(camera.position.z) <= 82.0;
            const walkGroundY = inMasaWalk
              ? getMasaGroundHeightAt(camera.position.x, camera.position.z)
              : 0.15;
            camera.position.y = THREE.MathUtils.damp(
              camera.position.y,
              walkGroundY + 2.30,
              8,
              delta
            );
            handles.setManualWalkPlayer(
              true,
              isMovingWalk,
              camera.position.x,
              walkGroundY,
              camera.position.z,
              walkHeadingYaw,
              0.56
            );

            const lookDist = 12;
            const cosP = Math.cos(ws.pitch);
            const tx = camera.position.x - Math.sin(ws.yaw) * cosP * lookDist;
            const ty = camera.position.y + Math.sin(ws.pitch) * lookDist;
            const tz = camera.position.z - Math.cos(ws.yaw) * cosP * lookDist;
            camera.lookAt(tx, ty, tz);
          } else {
            handles.setManualWalkPlayer(false, false, 0, 0, 0, 0);
          }
        }

        const isActiveTourStep =
          isTourTab && refs.tourPhaseRef.current === 'active';
        const isCrowdMoving = isActiveTourStep
          ? refs.tourPlayingRef.current
          : true;
        if (!isActiveTourStep && !refs.insideKaabaRef.current) {
          camera.updateMatrixWorld();
          _projScreenMatrix.multiplyMatrices(
            camera.projectionMatrix,
            camera.matrixWorldInverse
          );
          _frustum.setFromProjectionMatrix(_projScreenMatrix);
          handles.update(
            elapsed,
            isCrowdMoving,
            refs.tourSpeedRef.current,
            '',
            activeLapTimeFrac,
            refs.tourViewModeRef.current === 'overhead',
            undefined,
            camera.position,
            qualityCtrl.state,
            _frustum
          );
        } else if (refs.insideKaabaRef.current) {
          camera.updateMatrixWorld();
        }
        renderer.render(scene, camera);

        const isOverheadStep =
          isTourTab &&
          refs.tourPhaseRef.current === 'active' &&
          refs.tourViewModeRef.current === 'overhead';
        const heroWorldPos = isActiveTourStep
          ? handles.getTourHeroPosition(_heroNext)
          : _heroPos;
        const badgeHeadY = heroWorldPos.y + (isOverheadStep ? 4.4 : 2.9);

        if (refs.takbirBadgeRef.current) {
          if (heroTakbirThisFrame) {
            const w = container.clientWidth || window.innerWidth;
            const h = container.clientHeight || window.innerHeight;
            _projVec.set(heroWorldPos.x, badgeHeadY, heroWorldPos.z);
            _projVec.project(camera);
            if (_projVec.z <= 1 && _projVec.z >= -1) {
              const sx = ((_projVec.x + 1) / 2) * w;
              const sy = ((-_projVec.y + 1) / 2) * h;
              refs.takbirBadgeRef.current.style.display = 'block';
              refs.takbirBadgeRef.current.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
            } else {
              refs.takbirBadgeRef.current.style.display = 'none';
            }
          } else {
            refs.takbirBadgeRef.current.style.display = 'none';
          }
        }

        if (refs.heroBannerRef.current) {
          const el = refs.heroBannerRef.current;
          const isTopTourCardVisible = !(
            tourOnly &&
            refs.tourPhaseRef.current === 'active' &&
            !refs.tourDockVisibleRef.current
          );
          const isCompletionFloating =
            refs.tourBannerKeyRef.current === 'marwah-tahallul-completion' &&
            !(
              refs.tourProgressRef.current >= 0.99 &&
              !refs.tourPlayingRef.current
            );
          if (
            isTourTab &&
            refs.tourPhaseRef.current === 'active' &&
            refs.tourBannerActiveRef.current &&
            !heroTakbirThisFrame &&
            (!isTopTourCardVisible || isCompletionFloating) &&
            !refs.showTahallulCardRef.current
          ) {
            const w = container.clientWidth || window.innerWidth;
            const h = container.clientHeight || window.innerHeight;
            _projVec.set(heroWorldPos.x, badgeHeadY, heroWorldPos.z);
            _projVec.project(camera);
            if (_projVec.z <= 1 && _projVec.z >= -1) {
              const rawX = ((_projVec.x + 1) / 2) * w;
              const rawY = ((-_projVec.y + 1) / 2) * h;
              const elW = el.offsetWidth || 260;
              const elH = el.offsetHeight || 80;
              const halfW = elW / 2;
              const sx = THREE.MathUtils.clamp(
                rawX,
                halfW + 10,
                Math.max(halfW + 10, w - halfW - 10)
              );
              const topMin =
                (refs.tourDockVisibleRef.current || !tourOnly ? 148 : 16) + elH;
              const sy = THREE.MathUtils.clamp(
                rawY,
                Math.min(topMin, h - 24),
                h - 24
              );
              el.style.visibility = 'visible';
              el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
            } else {
              el.style.visibility = 'hidden';
            }
          } else {
            el.style.visibility = 'hidden';
          }
        }

        projectLabels(nowMs);

        if (!markedReady) {
          markedReady = true;
          setters.setSceneReady(true);
        }

        if (isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      cleanupScene = () => {
        disposed = true;
        refs.applyQualityPresetRef.current = null;
        refs.bumpActivityRef.current = null;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        ro?.disconnect();
        window.removeEventListener('resize', onResize);
        controls.removeEventListener('start', onControlStart);
        controls.removeEventListener('change', markActive);
        controls.dispose();
        domEl.removeEventListener('pointerdown', onPointerDown);
        domEl.removeEventListener('wheel', onWheel);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerCancel);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        domEl.removeEventListener('webglcontextlost', onContextLost);
        domEl.removeEventListener('webglcontextrestored', onContextRestored);
        unsubLivePrayer?.();
        handles.dispose();
        disposeSceneResources(scene, envRT ? [envRT] : [], renderer);
        clearTextureCanvasCache();
        renderer.dispose();
        container.innerHTML = '';
      };

      const startLoopAfterCompile = () => {
        if (outerDisposed || disposed) return;
        if (isSoftwareGl) {
          frameId = window.setTimeout(tick, 16);
        } else {
          tick();
        }
      };

      if (!isSoftwareGl) {
        controls.update();
        const compileAsync = (
          renderer as unknown as {
            compileAsync?: (
              s: THREE.Scene,
              c: THREE.Camera
            ) => Promise<void>;
          }
        ).compileAsync;
        if (typeof compileAsync === 'function') {
          compileAsync
            .call(renderer, scene, camera)
            .catch(() => {
              try {
                renderer.compile(scene, camera);
              } catch {}
            })
            .finally(startLoopAfterCompile);
        } else {
          try {
            renderer.compile(scene, camera);
          } catch {}
          startLoopAfterCompile();
        }
      } else {
        startLoopAfterCompile();
      }
    };

    initRaf = requestAnimationFrame(initScene);

    return () => {
      outerDisposed = true;
      cancelAnimationFrame(initRaf);
      cleanupScene?.();
    };
  }, [initialFocus, tourOnly, isEn, refs, setters]);
};
