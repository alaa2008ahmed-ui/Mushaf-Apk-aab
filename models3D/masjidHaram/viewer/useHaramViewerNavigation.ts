import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { registerBackInterceptor } from '../../../hooks/useBackButton';
import {
  buildExteriorLandmarkToGateWaypoints,
  HARAM_DIMENSIONS,
  HARAM_GATES,
  HARAM_LANDMARKS,
  HaramGateDirection,
  HaramGateInfo,
  HaramLandmarkInfo,
  KaabaInteriorHotspot,
  TOUR_EXTERIOR_ORIGINS,
  TourExteriorLandmarkOrigin,
  UMRAH_3D_TOUR_STOPS,
} from '../masjidHaram3DData';
import {
  HaramSceneHandles,
  HeroCharacterType,
  LightingPreset,
  MakkahLivePrayerSnapshot,
} from '../masjidHaram3DScene';
import { setTextureResolutionScale } from '../masjidHaram3DTextures';
import {
  getAdaptiveTextureScale,
  getStoredQualityPreset,
  setStoredQualityPreset,
  type GraphicsQualityPreset,
} from '../../shared/performance/threePerformanceOptimizer';
import type { Calculator3DStyles } from '../../../utils/styles/calculator3DStyles';
import { getSurfaceHudBg } from '../../shared/hud/unifiedHudTheme';
import { useLanguage } from '../../../context/LanguageContext';
import type {
  DockTab,
  HaramEngineStateSetters,
  HaramViewerMutableRefs,
  LiveLapBadge,
  ProjectedPin,
  TourRitualBanner,
  TourViewMode,
  ViewerMode,
} from './viewerTypes';
import {
  EXTERIOR_TOUR_LANDMARK_SET,
  getDeviceLightingPreset,
  invertSaiSpeedProgress,
  KAABA_INTERIOR_DEFAULT_FOV,
  mapSaiSpeedProgress,
  SAI_DESCENT_FRAC,
  SAI_DESCENT_T_JOIN,
  SAI_DESCENT_U_JOIN,
} from './tourAndMathHelpers';

export interface UseHaramViewerNavigationParams {
  s3d: Calculator3DStyles;
  onClose?: () => void;
  initialFocus: 'exterior' | 'kaaba' | 'gates' | 'masa' | 'walk' | 'tour';
  tourOnly: boolean;
}

export const useHaramViewerNavigation = ({
  s3d,
  onClose,
  initialFocus,
  tourOnly,
}: UseHaramViewerNavigationParams) => {
  const { language, isRTL } = useLanguage();
  const isEn = language === 'en';
  const startsInTour = tourOnly || initialFocus === 'tour';

  const mountRef = useRef<HTMLDivElement | null>(null);
  const joystickBaseRef = useRef<HTMLDivElement | null>(null);
  const qualityMenuRef = useRef<HTMLDivElement | null>(null);

  const [mode, setMode] = useState<ViewerMode>(initialFocus === 'walk' ? 'walk' : 'orbit');
  const [dockTab, setDockTab] = useState<DockTab>(
    startsInTour ? 'tour' : initialFocus === 'gates' ? 'gates' : 'landmarks'
  );
  const [dockExpanded, setDockExpanded] = useState<boolean>(true);
  const [lighting, setLighting] = useState<LightingPreset>(() => getDeviceLightingPreset());
  const [roofCutaway, setRoofCutaway] = useState<number>(0);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [showSurroundingLandmarks, setShowSurroundingLandmarks] = useState<boolean>(!startsInTour);
  const [gateFilter, setGateFilter] = useState<'all' | HaramGateDirection>('all');
  const [selectedGate, setSelectedGate] = useState<HaramGateInfo | null>(null);
  const [selectedLandmark, setSelectedLandmark] = useState<HaramLandmarkInfo | null>(() => {
    if (startsInTour || initialFocus === 'gates') return null;
    return (
      HARAM_LANDMARKS.find((l) =>
        initialFocus === 'kaaba'
          ? l.id === 'kaaba'
          : initialFocus === 'masa'
            ? l.id === 'safa-marwah'
            : l.id === 'exterior-overview'
      ) || HARAM_LANDMARKS[0]
    );
  });
  const [activeTourIdx, setActiveTourIdx] = useState<number>(0);
  const [tourPhase, setTourPhase] = useState<'choose-landmark' | 'active'>(
    startsInTour ? 'active' : 'choose-landmark'
  );
  const [tourViewMode, setTourViewMode] = useState<TourViewMode>('closeup');
  const [heroCharacter, setHeroCharacter] = useState<HeroCharacterType>('man');
  const [selectedTourOrigin, setSelectedTourOrigin] =
    useState<TourExteriorLandmarkOrigin | null>(() =>
      startsInTour ? TOUR_EXTERIOR_ORIGINS[0] : null
    );
  const [tourDockVisible, setTourDockVisible] = useState<boolean>(!startsInTour);
  const [tourPlaying, setTourPlaying] = useState<boolean>(startsInTour);
  const [tourSpeed, setTourSpeed] = useState<1 | 2 | 4>(1);
  const [tourProgress, setTourProgress] = useState<number>(0);
  const [tahallulStage, setTahallulStage] = useState<0 | 1 | 2>(0);
  const [liveLapBadge, setLiveLapBadge] = useState<LiveLapBadge | null>(null);
  const [tourRitualBanner, setTourRitualBanner] = useState<TourRitualBanner | null>(null);
  const [showTahallulCard, setShowTahallulCard] = useState<boolean>(false);
  const [gateRouteOrigin, setGateRouteOrigin] = useState<TourExteriorLandmarkOrigin | null>(null);
  const [gateRoutePlaying, setGateRoutePlaying] = useState<boolean>(false);
  const [gateRouteFinished, setGateRouteFinished] = useState<boolean>(false);
  const [gateRouteProgress, setGateRouteProgress] = useState<number>(0);
  const [webglError, setWebglError] = useState<boolean>(false);
  const [sceneReady, setSceneReady] = useState<boolean>(false);
  const [pins, setPins] = useState<ProjectedPin[]>([]);
  const [joystickKnob, setJoystickKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [qualityPreset, setQualityPreset] = useState<GraphicsQualityPreset>(() =>
    getStoredQualityPreset()
  );
  const [qualityMenuOpen, setQualityMenuOpen] = useState<boolean>(false);
  const [insideKaaba, setInsideKaaba] = useState<boolean>(false);
  const [selectedInteriorHotspot, setSelectedInteriorHotspot] =
    useState<KaabaInteriorHotspot | null>(null);
  const [makkahLivePrayerSnap, setMakkahLivePrayerSnap] =
    useState<MakkahLivePrayerSnapshot | null>(null);

  const modeRef = useRef<ViewerMode>(mode);
  const lightingRef = useRef<LightingPreset>(lighting);
  const dockTabRef = useRef<DockTab>(dockTab);
  const dockExpandedRef = useRef<boolean>(dockExpanded);
  const showLabelsRef = useRef<boolean>(showLabels);
  const showSurroundingLandmarksRef = useRef<boolean>(showSurroundingLandmarks);
  const roofCutawayRef = useRef<number>(roofCutaway);
  const selectedGateRef = useRef<HaramGateInfo | null>(selectedGate);
  const selectedLandmarkRef = useRef<HaramLandmarkInfo | null>(selectedLandmark);
  const activeTourIdxRef = useRef<number>(activeTourIdx);
  const tourPhaseRef = useRef<'choose-landmark' | 'active'>(tourPhase);
  const tourViewModeRef = useRef<TourViewMode>(tourViewMode);
  const heroCharacterRef = useRef<HeroCharacterType>(heroCharacter);
  const selectedTourOriginRef = useRef<TourExteriorLandmarkOrigin | null>(selectedTourOrigin);
  const tourDockVisibleRef = useRef<boolean>(tourDockVisible);
  const tourPlayingRef = useRef<boolean>(tourPlaying);
  const tourSpeedRef = useRef<1 | 2 | 4>(tourSpeed);
  const tourProgressRef = useRef<number>(0);
  const tourFollowCamRef = useRef<boolean>(true);
  const tourCamDetachedRef = useRef<boolean>(false);
  const gateRouteOriginRef = useRef<TourExteriorLandmarkOrigin | null>(gateRouteOrigin);
  const gateRoutePlayingRef = useRef<boolean>(gateRoutePlaying);
  const gateRouteFinishedRef = useRef<boolean>(gateRouteFinished);
  const gateRouteProgressRef = useRef<number>(0);
  const gateRouteDurationRef = useRef<number>(12);
  const sceneHandlesRef = useRef<HaramSceneHandles | null>(null);
  const threeSceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const takbirBadgeRef = useRef<HTMLDivElement | null>(null);
  const heroBannerRef = useRef<HTMLDivElement | null>(null);
  const fadeOverlayRef = useRef<HTMLDivElement | null>(null);
  const progressBarFillRef = useRef<HTMLDivElement | null>(null);
  const pinElsRef = useRef<Record<string, HTMLButtonElement | null>>({});
  const lastPinsKeyRef = useRef<string>('');
  const tourBannerActiveRef = useRef<boolean>(false);
  const tourBannerKeyRef = useRef<string>('');
  const showTahallulCardRef = useRef<boolean>(false);
  const qualityPresetRef = useRef<GraphicsQualityPreset>(qualityPreset);
  const applyQualityPresetRef = useRef<((preset: GraphicsQualityPreset) => void) | null>(null);
  const bumpActivityRef = useRef<(() => void) | null>(null);
  const onCloseRef = useRef<(() => void) | undefined>(onClose);
  const triggerSafeCloseRef = useRef<(fromPointerUp?: boolean) => void>(() => {});
  const closingGuardTimerRef = useRef<number | null>(null);
  const insideKaabaRef = useRef<boolean>(false);
  const kaabaFadeRef = useRef<{
    active: boolean;
    mode: 'enter' | 'exit';
    elapsed: number;
    swapped: boolean;
  }>({
    active: false,
    mode: 'enter',
    elapsed: 0,
    swapped: false,
  });
  const interiorCamStateRef = useRef<{
    yaw: number;
    pitch: number;
    targetYaw: number;
    targetPitch: number;
    fov: number;
    targetFov: number;
    looking: boolean;
    lookPointerId: number | null;
    lastX: number;
    lastY: number;
    savedCamPos: THREE.Vector3;
    savedTarget: THREE.Vector3;
    savedMode: ViewerMode;
  }>({
    yaw: 0,
    pitch: 0,
    targetYaw: 0,
    targetPitch: 0,
    fov: KAABA_INTERIOR_DEFAULT_FOV,
    targetFov: KAABA_INTERIOR_DEFAULT_FOV,
    looking: false,
    lookPointerId: null,
    lastX: 0,
    lastY: 0,
    savedCamPos: new THREE.Vector3(21, 14, 22),
    savedTarget: new THREE.Vector3(0, 3.8, 0),
    savedMode: 'orbit',
  });
  const camAnimRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(-152, 108, 174),
    target: new THREE.Vector3(0, 8, 8),
  });
  const tourFadeRef = useRef<{
    phase: 'none' | 'fade-out' | 'hold' | 'fade-in';
    opacity: number;
    holdElapsed: number;
    fadeStartMs?: number;
    targetIdx: number;
    autoPlay: boolean | undefined;
    pendingCommit: boolean;
  }>({
    phase: 'none',
    opacity: 0,
    holdElapsed: 0,
    fadeStartMs: 0,
    targetIdx: -1,
    autoPlay: undefined,
    pendingCommit: false,
  });
  const commitTourStopSwapRef = useRef<(idx: number, autoPlay?: boolean) => void>(() => {});
  const tourFollowTrackRef = useRef<{
    active: boolean;
    key: string;
    camPos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    key: '',
    camPos: new THREE.Vector3(),
    target: new THREE.Vector3(),
  });
  const walkStateRef = useRef<{
    yaw: number;
    pitch: number;
    joyX: number;
    joyY: number;
    keys: Record<string, boolean>;
    looking: boolean;
    lastPointerX: number;
    lastPointerY: number;
    lookPointerId: number | null;
  }>({
    yaw: 0,
    pitch: -0.05,
    joyX: 0,
    joyY: 0,
    keys: {},
    looking: false,
    lastPointerX: 0,
    lastPointerY: 0,
    lookPointerId: null,
  });

  const refs = useMemo<HaramViewerMutableRefs>(
    () => ({
      mountRef,
      joystickBaseRef,
      qualityMenuRef,
      modeRef,
      lightingRef,
      dockTabRef,
      dockExpandedRef,
      showLabelsRef,
      showSurroundingLandmarksRef,
      roofCutawayRef,
      selectedGateRef,
      selectedLandmarkRef,
      activeTourIdxRef,
      tourPhaseRef,
      tourViewModeRef,
      heroCharacterRef,
      selectedTourOriginRef,
      tourDockVisibleRef,
      tourPlayingRef,
      tourSpeedRef,
      tourProgressRef,
      tourFollowCamRef,
      tourCamDetachedRef,
      gateRouteOriginRef,
      gateRoutePlayingRef,
      gateRouteFinishedRef,
      gateRouteProgressRef,
      gateRouteDurationRef,
      sceneHandlesRef,
      threeSceneRef,
      cameraRef,
      controlsRef,
      takbirBadgeRef,
      heroBannerRef,
      fadeOverlayRef,
      progressBarFillRef,
      pinElsRef,
      lastPinsKeyRef,
      tourBannerActiveRef,
      tourBannerKeyRef,
      showTahallulCardRef,
      qualityPresetRef,
      applyQualityPresetRef,
      bumpActivityRef,
      onCloseRef,
      triggerSafeCloseRef,
      insideKaabaRef,
      kaabaFadeRef,
      tourFadeRef,
      commitTourStopSwapRef,
      interiorCamStateRef,
      camAnimRef,
      tourFollowTrackRef,
      walkStateRef,
    }),
    []
  );

  const engineSetters = useMemo<HaramEngineStateSetters>(
    () => ({
      setMode,
      setDockExpanded,
      setSelectedGate,
      setSelectedLandmark,
      setActiveTourIdx,
      setTourDockVisible,
      setTourPlaying,
      setTourProgress,
      setTahallulStage,
      setLiveLapBadge,
      setTourRitualBanner,
      setShowTahallulCard,
      setGateRoutePlaying,
      setGateRouteFinished,
      setGateRouteProgress,
      setWebglError,
      setSceneReady,
      setPins,
      setInsideKaaba,
      setSelectedInteriorHotspot,
      setMakkahLivePrayerSnap,
    }),
    []
  );

  const triggerSafeClose = useCallback((fromPointerUp = false) => {
    const closeFn = onCloseRef.current;
    if (!closeFn) return;

    const swallowGhostEvent = (ev: Event) => {
      ev.preventDefault();
      ev.stopPropagation();
      if ('stopImmediatePropagation' in ev && typeof ev.stopImmediatePropagation === 'function') {
        ev.stopImmediatePropagation();
      }
    };
    const eventTypes: Array<keyof WindowEventMap> = [
      'click',
      'dblclick',
      'mousedown',
      'mouseup',
      'contextmenu',
    ];
    eventTypes.forEach((type) => window.addEventListener(type, swallowGhostEvent, true));

    if (closingGuardTimerRef.current !== null) {
      window.clearTimeout(closingGuardTimerRef.current);
    }
    closingGuardTimerRef.current = window.setTimeout(() => {
      eventTypes.forEach((type) => window.removeEventListener(type, swallowGhostEvent, true));
      closingGuardTimerRef.current = null;
    }, 480);

    if (fromPointerUp) {
      window.setTimeout(() => {
        closeFn();
      }, 50);
    } else {
      closeFn();
    }
  }, []);

  useEffect(() => {
    onCloseRef.current = onClose;
    triggerSafeCloseRef.current = triggerSafeClose;
    const unregisterBack = onClose
      ? registerBackInterceptor(() => {
          if (insideKaabaRef.current || kaabaFadeRef.current.active) {
            return true;
          }
          triggerSafeClose(false);
          return true;
        })
      : undefined;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onClose) {
        if (insideKaabaRef.current || kaabaFadeRef.current.active) {
          return;
        }
        triggerSafeClose(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      unregisterBack?.();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, triggerSafeClose]);

  useEffect(() => {
    modeRef.current = mode;
    if (controlsRef.current) {
      controlsRef.current.enabled = mode === 'orbit';
    }
    if (mode === 'walk' && cameraRef.current) {
      const cam = cameraRef.current;
      if (cam.position.y > 14) {
        const startPos = selectedGateRef.current
          ? new THREE.Vector3(
              selectedGateRef.current.exteriorCamera[0] * 0.45 +
                selectedGateRef.current.position[0] * 0.55,
              2.45,
              selectedGateRef.current.exteriorCamera[2] * 0.45 +
                selectedGateRef.current.position[2] * 0.55
            )
          : new THREE.Vector3(0, 2.45, 76);
        camAnimRef.current.pos.copy(startPos);
        camAnimRef.current.target.set(0, 2.45, 0);
        camAnimRef.current.active = true;
      }
      if (!camAnimRef.current.active && sceneHandlesRef.current) {
        const safeStart = sceneHandlesRef.current.resolveWalkCollision(
          cam.position.x,
          cam.position.z,
          0.72
        );
        cam.position.x = safeStart.x;
        cam.position.z = safeStart.z;
      }
      const dir = new THREE.Vector3(0, 2.45, 0).sub(cam.position).normalize();
      walkStateRef.current.yaw = Math.atan2(-dir.x, -dir.z);
      walkStateRef.current.pitch = 0;
    }
  }, [mode]);

  useEffect(() => {
    showLabelsRef.current = showLabels;
  }, [showLabels]);

  useEffect(() => {
    showSurroundingLandmarksRef.current = showSurroundingLandmarks;
    const shouldShow =
      !tourOnly && dockTab !== 'tour' && showSurroundingLandmarks && !insideKaaba;
    sceneHandlesRef.current?.setSurroundingLandmarksVisible(shouldShow);
    bumpActivityRef.current?.();
    if (
      !shouldShow &&
      selectedLandmarkRef.current &&
      EXTERIOR_TOUR_LANDMARK_SET.has(selectedLandmarkRef.current.id)
    ) {
      setSelectedLandmark(null);
    }
  }, [showSurroundingLandmarks, tourOnly, dockTab, insideKaaba]);

  useEffect(() => {
    dockTabRef.current = dockTab;
  }, [dockTab]);

  useEffect(() => {
    dockExpandedRef.current = dockExpanded;
  }, [dockExpanded]);

  useEffect(() => {
    activeTourIdxRef.current = activeTourIdx;
  }, [activeTourIdx]);

  useEffect(() => {
    tourPhaseRef.current = tourPhase;
  }, [tourPhase]);

  useEffect(() => {
    tourViewModeRef.current = tourViewMode;
  }, [tourViewMode]);

  useEffect(() => {
    heroCharacterRef.current = heroCharacter;
  }, [heroCharacter]);

  useEffect(() => {
    selectedTourOriginRef.current = selectedTourOrigin;
  }, [selectedTourOrigin]);

  useEffect(() => {
    tourDockVisibleRef.current = tourDockVisible;
  }, [tourDockVisible]);

  useEffect(() => {
    tourPlayingRef.current = tourPlaying;
  }, [tourPlaying]);

  useEffect(() => {
    tourSpeedRef.current = tourSpeed;
  }, [tourSpeed]);

  useEffect(() => {
    selectedLandmarkRef.current = selectedLandmark;
  }, [selectedLandmark]);

  useEffect(() => {
    selectedGateRef.current = selectedGate;
    if (!gateRouteOriginRef.current) {
      if (dockTab === 'tour') {
        sceneHandlesRef.current?.showPathForGate(null);
      } else {
        sceneHandlesRef.current?.showPathForGate(selectedGate);
      }
    }
  }, [selectedGate, dockTab, tourPhase, activeTourIdx, selectedTourOrigin]);

  useEffect(() => {
    sceneHandlesRef.current?.setTourCrowdFilter?.(dockTab === 'tour' || tourOnly);
  }, [dockTab, tourOnly]);

  useEffect(() => {
    lightingRef.current = lighting;
    if (sceneHandlesRef.current && threeSceneRef.current && !insideKaabaRef.current) {
      sceneHandlesRef.current.applyLighting(lighting, threeSceneRef.current);
    }
  }, [lighting]);

  useEffect(() => {
    roofCutawayRef.current = roofCutaway;
    sceneHandlesRef.current?.setRoofCutaway(roofCutaway);
  }, [roofCutaway]);

  useEffect(() => {
    qualityPresetRef.current = qualityPreset;
    setStoredQualityPreset(qualityPreset);
    setTextureResolutionScale(getAdaptiveTextureScale(qualityPreset));
    applyQualityPresetRef.current?.(qualityPreset);
  }, [qualityPreset]);

  useEffect(() => {
    bumpActivityRef.current?.();
  }, [
    mode,
    lighting,
    roofCutaway,
    showLabels,
    selectedGate,
    selectedLandmark,
    dockTab,
    tourPhase,
    activeTourIdx,
    tourPlaying,
    tourViewMode,
    heroCharacter,
    gateRoutePlaying,
    qualityPreset,
  ]);

  useEffect(() => {
    if (!tourDockVisible || !dockExpanded || dockTab !== 'tour') {
      setQualityMenuOpen(false);
    }
  }, [tourDockVisible, dockExpanded, dockTab]);

  useEffect(() => {
    if (!qualityMenuOpen) return;
    const handleOutsidePointerDown = (e: PointerEvent) => {
      if (qualityMenuRef.current && !qualityMenuRef.current.contains(e.target as Node)) {
        setQualityMenuOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutsidePointerDown);
    return () => document.removeEventListener('pointerdown', handleOutsidePointerDown);
  }, [qualityMenuOpen]);

  const handleSelectHeroCharacter = useCallback((next: HeroCharacterType) => {
    const prev = heroCharacterRef.current;
    const wasFemale = prev === 'woman' || prev === 'child_f';
    const willBeFemale = next === 'woman' || next === 'child_f';

    if (
      wasFemale !== willBeFemale &&
      dockTabRef.current === 'tour' &&
      tourPhaseRef.current === 'active'
    ) {
      const activeStop = UMRAH_3D_TOUR_STOPS[activeTourIdxRef.current];
      if (activeStop?.ritualMode === 'sai-7') {
        const SAI_WALK_END = 0.78;
        const SAI_TOTAL_UNITS = 6 + SAI_WALK_END;
        const unitPos = tourProgressRef.current * SAI_TOTAL_UNITS;
        const lapIdx = Math.min(6, Math.floor(unitPos));
        const lapTimeFrac =
          lapIdx < 6
            ? unitPos - lapIdx
            : Math.min(1, (unitPos - 6) / SAI_WALK_END) * SAI_WALK_END;
        if (lapTimeFrac < SAI_WALK_END) {
          const walkFrac = lapTimeFrac / SAI_WALK_END;
          if (walkFrac >= SAI_DESCENT_FRAC) {
            const laneWalkU = THREE.MathUtils.clamp(
              (walkFrac - SAI_DESCENT_FRAC) / (1 - SAI_DESCENT_FRAC),
              0,
              1
            );
            let nextLaneWalkU = laneWalkU;
            if (!wasFemale && willBeFemale) {
              const remappedT = THREE.MathUtils.lerp(SAI_DESCENT_T_JOIN, 1, laneWalkU);
              const curU = mapSaiSpeedProgress(remappedT, lapIdx);
              nextLaneWalkU = THREE.MathUtils.clamp(
                (curU - SAI_DESCENT_U_JOIN) / Math.max(1e-6, 1 - SAI_DESCENT_U_JOIN),
                0,
                1
              );
            } else if (wasFemale && !willBeFemale) {
              const curU = THREE.MathUtils.lerp(SAI_DESCENT_U_JOIN, 1, laneWalkU);
              const targetT = invertSaiSpeedProgress(curU, lapIdx);
              nextLaneWalkU = THREE.MathUtils.clamp(
                (targetT - SAI_DESCENT_T_JOIN) / Math.max(1e-6, 1 - SAI_DESCENT_T_JOIN),
                0,
                1
              );
            }
            const nextWalkFrac = SAI_DESCENT_FRAC + nextLaneWalkU * (1 - SAI_DESCENT_FRAC);
            const nextUnitPos = lapIdx + nextWalkFrac * SAI_WALK_END;
            const nextP = THREE.MathUtils.clamp(nextUnitPos / SAI_TOTAL_UNITS, 0, 1);
            tourProgressRef.current = nextP;
            setTourProgress(nextP);
          }
        }
      } else if (activeStop?.ritualMode === 'marwah-tahallul' && tourProgressRef.current >= 0.28) {
        camAnimRef.current.active = false;
        tourCamDetachedRef.current = false;
        tourFollowCamRef.current = true;
      }
    }

    setHeroCharacter(next);
    heroCharacterRef.current = next;
  }, []);

  const handleToggleHeroCharacterInTour = useCallback(() => {
    const isCurrentlyFemale =
      heroCharacterRef.current === 'woman' || heroCharacterRef.current === 'child_f';
    handleSelectHeroCharacter(isCurrentlyFemale ? 'man' : 'woman');
  }, [handleSelectHeroCharacter]);

  const stopGateRouteTour = useCallback((restoreGatePath = true) => {
    gateRouteOriginRef.current = null;
    gateRoutePlayingRef.current = false;
    gateRouteFinishedRef.current = false;
    gateRouteProgressRef.current = 0;
    setGateRouteOrigin(null);
    setGateRoutePlaying(false);
    setGateRouteFinished(false);
    setGateRouteProgress(0);
    sceneHandlesRef.current?.setLandmarkToGatePath(null);
    if (restoreGatePath && selectedGateRef.current) {
      sceneHandlesRef.current?.showPathForGate(selectedGateRef.current);
    }
  }, []);

  const flyToView = useCallback(
    (camPos: [number, number, number], targetPos: [number, number, number], forceOrbit = false) => {
      if (forceOrbit && modeRef.current !== 'orbit') {
        setMode('orbit');
      }
      camAnimRef.current.pos.set(camPos[0], camPos[1], camPos[2]);
      camAnimRef.current.target.set(targetPos[0], targetPos[1], targetPos[2]);
      camAnimRef.current.active = true;

      const dx = targetPos[0] - camPos[0];
      const dy = targetPos[1] - camPos[1];
      const dz = targetPos[2] - camPos[2];
      const horiz = Math.hypot(dx, dz) || 1;
      walkStateRef.current.yaw = Math.atan2(-dx, -dz);
      walkStateRef.current.pitch = THREE.MathUtils.clamp(Math.atan2(dy, horiz), -0.8, 0.8);
    },
    []
  );

  const handleSelectLandmark = useCallback(
    (lm: HaramLandmarkInfo) => {
      stopGateRouteTour(false);
      setSelectedLandmark(lm);
      setSelectedGate(null);
      flyToView(lm.cameraOffset, lm.targetOffset, true);
    },
    [flyToView, stopGateRouteTour]
  );

  const handleSelectGate = useCallback(
    (gate: HaramGateInfo, enterInside = false) => {
      stopGateRouteTour(false);
      setSelectedGate(gate);
      setSelectedLandmark(null);
      if (enterInside) {
        setMode('walk');
        const startX = gate.exteriorCamera[0] * 0.4 + gate.position[0] * 0.6;
        const startZ = gate.exteriorCamera[2] * 0.4 + gate.position[2] * 0.6;
        flyToView([startX, 2.5, startZ], gate.interiorWalkPoint, false);
      } else {
        flyToView(gate.exteriorCamera, [gate.position[0], 5, gate.position[2]], true);
      }
    },
    [flyToView, stopGateRouteTour]
  );

  const isLiveCongregationActive = Boolean(
    !tourOnly &&
      makkahLivePrayerSnap?.active &&
      (makkahLivePrayerSnap?.autoLiveEnabled || makkahLivePrayerSnap?.isPreview)
  );

  useEffect(() => {
    if (isLiveCongregationActive && gateRouteOriginRef.current) {
      stopGateRouteTour(true);
    }
  }, [isLiveCongregationActive, stopGateRouteTour]);

  const handleStartGateRouteFromLandmark = useCallback(
    (gate: HaramGateInfo, origin: TourExteriorLandmarkOrigin) => {
      const handles = sceneHandlesRef.current;
      const liveSnap = handles?.makkahLivePrayer?.getSnapshot();
      if (
        !tourOnly &&
        liveSnap?.active &&
        (liveSnap.autoLiveEnabled || liveSnap.isPreview)
      ) {
        return;
      }
      const waypoints = buildExteriorLandmarkToGateWaypoints(origin.landmarkId, gate);
      gateRouteOriginRef.current = origin;
      gateRoutePlayingRef.current = true;
      gateRouteFinishedRef.current = false;
      gateRouteProgressRef.current = 0;

      setGateRouteOrigin(origin);
      setGateRoutePlaying(true);
      setGateRouteFinished(false);
      setGateRouteProgress(0);
      setSelectedGate(gate);
      selectedGateRef.current = gate;
      setSelectedLandmark(null);
      setRoofCutaway(0);
      setShowLabels(true);
      showLabelsRef.current = true;
      setDockExpanded(false);
      if (modeRef.current !== 'orbit') {
        setMode('orbit');
      }
      camAnimRef.current.active = false;
      tourCamDetachedRef.current = false;
      tourFollowCamRef.current = true;

      if (handles) {
        handles.showPathForGate(null);
        handles.setLandmarkToGatePath(waypoints, gate);
        const len = handles.getLandmarkToGateLength();
        gateRouteDurationRef.current = Math.max(8, Math.min(22, len / 12));
      }
    },
    [tourOnly]
  );

  const handleEnterFromSelectedGate = useCallback(() => {
    if (!selectedGate) return;
    stopGateRouteTour(true);
    setMode('walk');
    const startX = selectedGate.position[0];
    const startZ = selectedGate.position[2];
    const target: [number, number, number] =
      selectedGate.leadsTo === 'masa'
        ? [HARAM_DIMENSIONS.masaX, 2.6, selectedGate.position[2] >= 0 ? 34 : -34]
        : [0, 3.2, 0];
    flyToView([startX, 2.5, startZ], target, false);
  }, [selectedGate, flyToView, stopGateRouteTour]);

  const handleEnterSafaMarwahWalk = useCallback(() => {
    setRoofCutaway(0);
    setMode('walk');
    const lmId = selectedLandmark?.id;
    const mx = HARAM_DIMENSIONS.masaX;
    if (lmId === 'marwah-mount') {
      flyToView([mx, 3.2, -52], [mx, 3.6, -70], false);
    } else if (lmId === 'safa-mount') {
      flyToView([mx, 3.2, 52], [mx, 3.6, 70], false);
    } else {
      flyToView([mx, 2.45, 56], [mx, 2.45, -56], false);
    }
  }, [selectedLandmark, flyToView]);

  const handleEnterKaabaInterior = useCallback(() => {
    if (tourOnly || insideKaabaRef.current || kaabaFadeRef.current.active) return;
    stopGateRouteTour(false);
    camAnimRef.current.active = false;
    kaabaFadeRef.current = {
      active: true,
      mode: 'enter',
      elapsed: 0,
      swapped: false,
    };
    bumpActivityRef.current?.();
  }, [tourOnly, stopGateRouteTour]);

  const handleExitKaabaInterior = useCallback(() => {
    if (!insideKaabaRef.current || kaabaFadeRef.current.active) return;
    kaabaFadeRef.current = {
      active: true,
      mode: 'exit',
      elapsed: 0,
      swapped: false,
    };
    bumpActivityRef.current?.();
  }, []);

  const commitTourStopSwap = useCallback((idx: number, autoPlay?: boolean) => {
    const clamped = Math.max(0, Math.min(UMRAH_3D_TOUR_STOPS.length - 1, idx));
    setActiveTourIdx(clamped);
    activeTourIdxRef.current = clamped;
    tourProgressRef.current = 0;
    setTourProgress(0);
    if (progressBarFillRef.current) {
      const pct = (clamped / UMRAH_3D_TOUR_STOPS.length) * 100;
      progressBarFillRef.current.style.width = `${Math.min(100, Math.max(1, pct))}%`;
    }
    setTahallulStage(0);
    setLiveLapBadge(null);
    showTahallulCardRef.current = false;
    setShowTahallulCard(false);
    tourBannerActiveRef.current = false;
    tourBannerKeyRef.current = '';
    camAnimRef.current.active = false;
    tourCamDetachedRef.current = false;
    tourFollowCamRef.current = true;
    if (autoPlay === true) {
      setTourPlaying(true);
      tourPlayingRef.current = true;
      setTourDockVisible(false);
      tourDockVisibleRef.current = false;
    } else if (autoPlay === false) {
      setTourPlaying(false);
      tourPlayingRef.current = false;
    }
    if (modeRef.current !== 'orbit') {
      setMode('orbit');
    }
    const stop = UMRAH_3D_TOUR_STOPS[clamped];
    const origin = selectedTourOriginRef.current;
    if ((clamped === 0 || clamped === 1) && origin && !tourOnly) {
      const g = HARAM_GATES.find((item) => item.id === origin.nearestGateId) || null;
      setSelectedGate(g);
      setSelectedLandmark(null);
    } else {
      setSelectedGate(null);
      if (stop.landmarkId && stop.ritualMode !== 'marwah-tahallul') {
        const lm = HARAM_LANDMARKS.find((item) => item.id === stop.landmarkId) || null;
        setSelectedLandmark(lm);
      } else {
        setSelectedLandmark(null);
        if (stop.ritualMode === 'marwah-tahallul') {
          lastPinsKeyRef.current = '';
          setPins([]);
        }
      }
    }
  }, [tourOnly]);

  useEffect(() => {
    commitTourStopSwapRef.current = commitTourStopSwap;
  }, [commitTourStopSwap]);

  const handleTourStop = useCallback((idx: number, autoPlay = true) => {
    const clamped = Math.max(0, Math.min(UMRAH_3D_TOUR_STOPS.length - 1, idx));
    bumpActivityRef.current?.();
    const curOpacity =
      tourFadeRef.current.phase === 'none' ? 0 : tourFadeRef.current.opacity;
    tourFadeRef.current = {
      phase: 'fade-out',
      opacity: curOpacity,
      holdElapsed: 0,
      fadeStartMs: performance.now() - curOpacity * 450,
      targetIdx: clamped,
      autoPlay,
      pendingCommit: true,
    };
  }, []);

  const handleSkipTourStage = useCallback(() => {
    const tf = tourFadeRef.current;
    const baseIdx =
      tf.phase === 'fade-out' && tf.pendingCommit && tf.targetIdx >= 0
        ? tf.targetIdx
        : activeTourIdxRef.current;
    if (baseIdx >= UMRAH_3D_TOUR_STOPS.length - 1) return;
    setTourDockVisible(false);
    tourDockVisibleRef.current = false;
    handleTourStop(baseIdx + 1, true);
  }, [handleTourStop]);

  const handleSelectTourExteriorLandmark = useCallback(
    (origin: TourExteriorLandmarkOrigin) => {
      tourFadeRef.current = {
        phase: 'none',
        opacity: 0,
        holdElapsed: 0,
        fadeStartMs: 0,
        targetIdx: -1,
        autoPlay: undefined,
        pendingCommit: false,
      };
      if (fadeOverlayRef.current) {
        fadeOverlayRef.current.style.opacity = '0';
        fadeOverlayRef.current.style.display = 'none';
      }
      setSelectedTourOrigin(origin);
      selectedTourOriginRef.current = origin;
      setTourPhase('active');
      tourPhaseRef.current = 'active';
      setTourDockVisible(false);
      tourDockVisibleRef.current = false;
      setRoofCutaway(0);
      setShowLabels(true);
      showLabelsRef.current = true;
      commitTourStopSwap(0, true);
    },
    [commitTourStopSwap]
  );

  const updateJoystickFromEvent = useCallback((clientX: number, clientY: number) => {
    const base = joystickBaseRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoystickKnob({ x: dx, y: dy });
    walkStateRef.current.joyX = dx / maxR;
    walkStateRef.current.joyY = -dy / maxR;
  }, []);

  const resetJoystick = useCallback(() => {
    setJoystickKnob({ x: 0, y: 0 });
    walkStateRef.current.joyX = 0;
    walkStateRef.current.joyY = 0;
  }, []);

  const handleToggleMakkahLiveAuto = useCallback(() => {
    const h = sceneHandlesRef.current?.makkahLivePrayer;
    if (!h) return;
    const cur = h.getSnapshot();
    h.setAutoLiveEnabled(!cur.autoLiveEnabled);
    bumpActivityRef.current?.();
  }, []);

  const handleToggleMakkahAudioMute = useCallback(() => {
    const h = sceneHandlesRef.current?.makkahLivePrayer;
    if (!h) return;
    h.toggleAudioMute();
    bumpActivityRef.current?.();
  }, []);

  const handleUnlockMakkahAudio = useCallback((forceUnmute = false) => {
    const h = sceneHandlesRef.current?.makkahLivePrayer;
    if (!h) return;
    h.unlockAudio(forceUnmute);
    bumpActivityRef.current?.();
  }, []);

  const filteredGates = useMemo(() => {
    return HARAM_GATES.filter((g) => {
      if (gateFilter !== 'all' && g.direction !== gateFilter) return false;
      return true;
    });
  }, [gateFilter]);

  const surfaceHudBg = getSurfaceHudBg(s3d.isBlackTheme);

  return {
    isEn,
    isRTL,
    surfaceHudBg,
    refs,
    engineSetters,
    state: {
      mode,
      dockTab,
      dockExpanded,
      lighting,
      roofCutaway,
      showLabels,
      showSurroundingLandmarks,
      gateFilter,
      filteredGates,
      selectedGate,
      selectedLandmark,
      activeTourIdx,
      tourPhase,
      tourViewMode,
      heroCharacter,
      selectedTourOrigin,
      tourDockVisible,
      tourPlaying,
      tourSpeed,
      tourProgress,
      tahallulStage,
      liveLapBadge,
      tourRitualBanner,
      showTahallulCard,
      gateRouteOrigin,
      gateRoutePlaying,
      gateRouteFinished,
      gateRouteProgress,
      webglError,
      sceneReady,
      pins,
      joystickKnob,
      qualityPreset,
      qualityMenuOpen,
      insideKaaba,
      selectedInteriorHotspot,
      makkahLivePrayerSnap,
    },
    setters: {
      setMode,
      setDockTab,
      setDockExpanded,
      setLighting,
      setRoofCutaway,
      setShowLabels,
      setShowSurroundingLandmarks,
      setGateFilter,
      setSelectedGate,
      setSelectedLandmark,
      setTourViewMode,
      setTourDockVisible,
      setTourPlaying,
      setTourSpeed,
      setTourProgress,
      setGateRoutePlaying,
      setQualityPreset,
      setQualityMenuOpen,
      setSelectedInteriorHotspot,
    },
    actions: {
      triggerSafeClose,
      handleSelectHeroCharacter,
      handleToggleHeroCharacterInTour,
      stopGateRouteTour,
      handleSelectLandmark,
      handleSelectGate,
      handleStartGateRouteFromLandmark,
      handleEnterFromSelectedGate,
      handleEnterSafaMarwahWalk,
      handleEnterKaabaInterior,
      handleExitKaabaInterior,
      handleTourStop,
      handleSkipTourStage,
      handleSelectTourExteriorLandmark,
      updateJoystickFromEvent,
      resetJoystick,
      handleToggleMakkahLiveAuto,
      handleToggleMakkahAudioMute,
      handleUnlockMakkahAudio,
    },
  };
};
