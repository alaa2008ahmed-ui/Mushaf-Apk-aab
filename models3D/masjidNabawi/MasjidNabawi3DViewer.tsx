import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Home, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import {
  isInsideNabawiFootprint,
  NABAWI_DIMENSIONS,
  NABAWI_GATES,
  NABAWI_LANDMARKS,
  NabawiGateInfo,
  NabawiLandmarkInfo,
} from './masjidNabawi3DData';
import {
  buildMasjidNabawiScene,
  MadinahLivePrayerSnapshot,
  NabawiSceneHandles,
} from './masjidNabawi3DScene';
import { NabawiLivePrayerOverlay } from './NabawiLivePrayerOverlay';
import {
  clearNabawiTextureCache,
  prewarmNabawiTextureCanvases,
  setNabawiTextureResolutionScale,
} from './masjidNabawi3DTextures';
import {
  AdaptiveQualityController,
  applyDirectionalShadowQuality,
  detectLowEndDevice,
  disposeSceneResources,
  getAdaptiveTextureScale,
  getCappedPixelRatio,
  type GraphicsQualityPreset,
} from '../shared/performance/threePerformanceOptimizer';
import type { Calculator3DStyles } from '../../utils/styles/calculator3DStyles';
import type { LightingPreset } from '../shared/environment/realisticSkyDome';
import {
  getSurfaceHudBg,
  HUD_BOTTOM_STYLE,
  HUD_BOTTOM_WRAPPER,
  HUD_BTN_ACTIVE,
  HUD_BTN_INACTIVE,
  HUD_CARD_SHELL,
  HUD_CIRCLE_BTN,
  HUD_SUBPANEL,
  HUD_SWITCH_TRACK_BASE,
  HUD_SWITCH_TRACK_OFF,
  HUD_SWITCH_TRACK_ON,
  HUD_TAB_BTN_ACTIVE,
  HUD_TAB_BTN_BASE,
  HUD_TAB_BTN_INACTIVE,
  HUD_TAB_TRACK,
  HUD_TOP_STYLE,
  HUD_TOP_WRAPPER,
} from '../shared/hud/unifiedHudTheme';

interface MasjidNabawi3DViewerProps {
  s3d: Calculator3DStyles;
  onClose?: () => void;
}

interface ProjectedPin {
  id: string;
  label: string;
  x: number;
  y: number;
  kind: 'landmark' | 'gate';
}

const getMadinahLightingPreset = (): LightingPreset => {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Riyadh',
      hour: 'numeric',
      minute: 'numeric',
      hour12: false,
    }).formatToParts(new Date());
    const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '12');
    const m = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');
    const mins = (Number.isFinite(h) ? h : 12) * 60 + (Number.isFinite(m) ? m : 0);
    if (mins >= 5 * 60 + 30 && mins < 17 * 60 + 30) return 'day';
    if (mins >= 17 * 60 + 30 && mins <= 18 * 60 + 45) return 'sunset';
    return 'night';
  } catch {
    return 'day';
  }
};

const NABAWI_QUALITY_STORAGE_KEY = 'nabawi_3d_quality_preset_v1';

const getNabawiStoredQualityPreset = (): GraphicsQualityPreset => {
  try {
    const val =
      typeof window !== 'undefined'
        ? window.localStorage.getItem(NABAWI_QUALITY_STORAGE_KEY)
        : null;
    if (val === 'auto' || val === 'high' || val === 'balanced' || val === 'eco') {
      return val;
    }
  } catch {}
  return 'eco';
};

const setNabawiStoredQualityPreset = (preset: GraphicsQualityPreset): void => {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(NABAWI_QUALITY_STORAGE_KEY, preset);
    }
  } catch {}
};

const QUALITY_PRESET_ORDER: GraphicsQualityPreset[] = ['auto', 'high', 'balanced', 'eco'];

const getQualityPresetLabel = (preset: GraphicsQualityPreset, isEn: boolean): string => {
  switch (preset) {
    case 'auto':
      return isEn ? 'Auto' : 'تلقائي';
    case 'high':
      return isEn ? 'High' : 'عالي';
    case 'balanced':
      return isEn ? 'Balanced' : 'متوازن';
    case 'eco':
      return isEn ? 'Eco' : 'توفير';
  }
};

const detectSoftwareWebGL = (): boolean => {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return false;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      const rendererName = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '').toLowerCase();
      if (
        rendererName.includes('swiftshader') ||
        rendererName.includes('llvmpipe') ||
        rendererName.includes('software')
      ) {
        return true;
      }
    }
  } catch {}
  return false;
};

// Reusable math scratch vectors (zero per-frame allocations)
const _projVec = new THREE.Vector3();
const _visTestVec = new THREE.Vector3();
const _camOffsetVec = new THREE.Vector3();
const _walkForward = new THREE.Vector3();
const _walkRight = new THREE.Vector3();
const _camForwardVec = new THREE.Vector3();
const _prevCamPos = new THREE.Vector3();
const _camMoveVec = new THREE.Vector3();
const _pushDirVec = new THREE.Vector3();
const _pushDeltaVec = new THREE.Vector3();
const _pinchRaycaster = new THREE.Raycaster();
const _pinchNdc = new THREE.Vector2();
const _pinchHitTmp = new THREE.Vector3();
const _pinchTargetAnchor = new THREE.Vector3();
const _pinchToTargetTmp = new THREE.Vector3();
const _sweepDir = new THREE.Vector3();
const _probeDir = new THREE.Vector3();
const _probeOrigin = new THREE.Vector3();

const MasjidNabawi3DViewer: React.FC<MasjidNabawi3DViewerProps> = ({ s3d, onClose }) => {
  const { language, isRTL } = useLanguage();
  const isEn = language === 'en';

  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneHandlesRef = useRef<NabawiSceneHandles | null>(null);
  const threeSceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);

  const initialPreset = useRef<LightingPreset>(getMadinahLightingPreset()).current;
  const [sceneReady, setSceneReady] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [lighting, setLighting] = useState<LightingPreset>(initialPreset);
  const [umbrellasOpen, setUmbrellasOpen] = useState<boolean>(initialPreset === 'day');
  const [domesOpen, setDomesOpen] = useState<boolean>(false);
  const [mode, setMode] = useState<'orbit' | 'walk'>('orbit');
  const [dockTab, setDockTab] = useState<'landmarks' | 'gates' | 'settings'>('landmarks');
  const [hudVisible, setHudVisible] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [selectedLandmark, setSelectedLandmark] = useState<NabawiLandmarkInfo | null>(
    NABAWI_LANDMARKS[0]
  );
  const [selectedGate, setSelectedGate] = useState<NabawiGateInfo | null>(null);
  const [pins, setPins] = useState<ProjectedPin[]>([]);
  const [qualityPreset, setQualityPreset] = useState<GraphicsQualityPreset>(() =>
    getNabawiStoredQualityPreset()
  );
  const [madinahLivePrayerSnap, setMadinahLivePrayerSnap] =
    useState<MadinahLivePrayerSnapshot | null>(null);

  const lightingRef = useRef<LightingPreset>(initialPreset);
  const umbrellasOpenRef = useRef<boolean>(initialPreset === 'day');
  const domesOpenRef = useRef<boolean>(false);
  const modeRef = useRef<'orbit' | 'walk'>('orbit');
  const showLabelsRef = useRef<boolean>(true);
  const hudVisibleRef = useRef<boolean>(true);
  const selectedGateIdRef = useRef<string | null>(null);
  const qualityPresetRef = useRef<GraphicsQualityPreset>(qualityPreset);
  const hasEnvMapRef = useRef<boolean>(qualityPreset !== 'eco');
  const isEcoRef = useRef<boolean>(qualityPreset === 'eco');
  const applyQualityPresetRef = useRef<((p: GraphicsQualityPreset) => void) | null>(null);
  const bumpActivityRef = useRef<(() => void) | null>(null);
  const pinElsRef = useRef<Record<string, HTMLButtonElement | null>>({});
  const lastPinsKeyRef = useRef<string>('');

  const camAnimRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(),
    target: new THREE.Vector3(),
  });

  const walkStateRef = useRef({
    yaw: -Math.PI / 2,
    pitch: 0,
    joyX: 0,
    joyY: 0,
    looking: false,
    lookPointerId: null as number | null,
    lastPointerX: 0,
    lastPointerY: 0,
    keys: {} as Record<string, boolean>,
  });
  const joystickBaseRef = useRef<HTMLDivElement | null>(null);
  const [joystickKnob, setJoystickKnob] = useState({ x: 0, y: 0 });

  useEffect(() => {
    modeRef.current = mode;
    if (controlsRef.current) {
      controlsRef.current.enabled = mode === 'orbit';
    }
    bumpActivityRef.current?.();
  }, [mode]);

  useEffect(() => {
    lightingRef.current = lighting;
    if (sceneHandlesRef.current && threeSceneRef.current) {
      sceneHandlesRef.current.applyLighting(
        lighting,
        threeSceneRef.current,
        hasEnvMapRef.current,
        isEcoRef.current
      );
      // Automatically open umbrellas by day and close them gradually at sunset & night
      const autoOpen = lighting === 'day';
      setUmbrellasOpen(autoOpen);
      umbrellasOpenRef.current = autoOpen;
      sceneHandlesRef.current.setUmbrellasTargetOpen(autoOpen);
      bumpActivityRef.current?.();
    }
  }, [lighting]);

  useEffect(() => {
    umbrellasOpenRef.current = umbrellasOpen;
    if (sceneHandlesRef.current) {
      sceneHandlesRef.current.setUmbrellasTargetOpen(umbrellasOpen);
      bumpActivityRef.current?.();
    }
  }, [umbrellasOpen]);

  useEffect(() => {
    domesOpenRef.current = domesOpen;
    if (sceneHandlesRef.current) {
      sceneHandlesRef.current.setSlidingDomesTargetOpen(domesOpen);
      bumpActivityRef.current?.();
    }
  }, [domesOpen]);

  useEffect(() => {
    showLabelsRef.current = showLabels;
    bumpActivityRef.current?.();
  }, [showLabels]);

  useEffect(() => {
    hudVisibleRef.current = hudVisible;
    bumpActivityRef.current?.();
  }, [hudVisible]);

  useEffect(() => {
    selectedGateIdRef.current = selectedGate?.id ?? null;
  }, [selectedGate]);

  useEffect(() => {
    qualityPresetRef.current = qualityPreset;
    setNabawiStoredQualityPreset(qualityPreset);
    setNabawiTextureResolutionScale(getAdaptiveTextureScale(qualityPreset));
    applyQualityPresetRef.current?.(qualityPreset);
  }, [qualityPreset]);

  const flyToView = useCallback(
    (
      pos: [number, number, number],
      target: [number, number, number],
      orbitMode = true
    ) => {
      if (orbitMode) {
        if (modeRef.current !== 'orbit') setMode('orbit');
      } else if (modeRef.current !== 'walk') {
        setMode('walk');
      }
      camAnimRef.current.pos.set(pos[0], pos[1], pos[2]);
      camAnimRef.current.target.set(target[0], target[1], target[2]);
      camAnimRef.current.active = true;
      if (!orbitMode) {
        const dx = target[0] - pos[0];
        const dy = target[1] - pos[1];
        const dz = target[2] - pos[2];
        walkStateRef.current.yaw = Math.atan2(-dx, -dz);
        walkStateRef.current.pitch = THREE.MathUtils.clamp(
          Math.atan2(dy, Math.hypot(dx, dz)),
          -0.8,
          0.9
        );
      }
      bumpActivityRef.current?.();
    },
    []
  );

  const handleSelectLandmark = useCallback(
    (lm: NabawiLandmarkInfo) => {
      setSelectedGate(null);
      sceneHandlesRef.current?.setHighlightGate(null);
      setSelectedLandmark(lm);
      flyToView(lm.cameraOffset, lm.targetOffset, true);
    },
    [flyToView]
  );

  const handleSelectGate = useCallback(
    (gate: NabawiGateInfo) => {
      setSelectedLandmark(null);
      setSelectedGate(gate);
      sceneHandlesRef.current?.setHighlightGate(gate);
      flyToView(
        gate.exteriorCamera,
        [gate.position[0], gate.id === 'bab-al-malik-fahd' ? 10.0 : 8.8, gate.position[2]],
        true
      );
    },
    [flyToView]
  );

  const handleWalkIntoSelected = useCallback(() => {
    if (selectedGate) {
      const p = selectedGate.exteriorCamera;
      const t = selectedGate.interiorWalkPoint;
      flyToView([p[0] * 0.8, 2.55, p[2] * 0.8], [t[0], 2.55, t[2]], false);
      return;
    }
    if (selectedLandmark?.walkEntry) {
      const { pos, yaw } = selectedLandmark.walkEntry;
      const tx = pos[0] - Math.sin(yaw) * 14;
      const tz = pos[2] - Math.cos(yaw) * 14;
      flyToView(pos, [tx, pos[1], tz], false);
      return;
    }
    // Default walk inside Rawdah al-Sharifah facing Qiblah
    flyToView([18, 2.55, 34], [18, 2.55, 52], false);
  }, [selectedGate, selectedLandmark, flyToView]);

  const handleToggleUmbrellas = useCallback(() => {
    setUmbrellasOpen((prev) => !prev);
  }, []);

  const handleToggleDomes = useCallback(() => {
    setDomesOpen((prev) => !prev);
  }, []);

  // Initialize Three.js WebGL Scene
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let outerDisposed = false;
    let initRaf = 0;
    let cleanupScene: (() => void) | null = null;

    const initScene = () => {
      if (outerDisposed) return;

      const isSoftwareGl = detectSoftwareWebGL();
      const isHighDpi =
        (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1) > 1.25;
      const presetNow = qualityPresetRef.current;
      setNabawiTextureResolutionScale(getAdaptiveTextureScale(presetNow));
      prewarmNabawiTextureCanvases();

      const qualityCtrl = new AdaptiveQualityController(isSoftwareGl, presetNow);
      const isMobileDevice =
        typeof navigator !== 'undefined' &&
        /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
      const useLogDepth =
        !isSoftwareGl &&
        !isMobileDevice &&
        !detectLowEndDevice() &&
        presetNow === 'high';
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
          setWebglError(true);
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
      threeSceneRef.current = scene;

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
      scene.environment = qualityCtrl.state.enableEnvMap ? ensureEnvRT()?.texture ?? null : null;

      const camera = new THREE.PerspectiveCamera(54, width / height, 0.6, 1800);
      const startLm = NABAWI_LANDMARKS[0];
      camera.position.set(...startLm.cameraOffset);
      cameraRef.current = camera;

      const ORBIT_MIN_DISTANCE = 2.6;
      const ORBIT_MAX_DISTANCE = 420;
      const CAM_WALL_CLEARANCE = 1.0;
      const CAM_MIN_FLOOR_Y = 1.5;
      const TARGET_MIN_Y = 1.2;
      const TARGET_MAX_Y = 48;

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.rotateSpeed = 0.45;
      controls.zoomSpeed = 0.55;
      controls.panSpeed = 0.55;
      controls.screenSpacePanning = false;
      controls.minDistance = ORBIT_MIN_DISTANCE;
      controls.maxDistance = ORBIT_MAX_DISTANCE;
      controls.maxPolarAngle = Math.PI * 0.72;
      controls.target.set(...startLm.targetOffset);
      controls.enabled = modeRef.current === 'orbit';
      controlsRef.current = controls;

      let lastInteractionMs = performance.now();
      const markActive = () => {
        lastInteractionMs = performance.now();
      };

      const onControlStart = () => {
        markActive();
        camAnimRef.current.active = false;
      };
      controls.addEventListener('start', onControlStart);
      controls.addEventListener('change', markActive);

      let handles: NabawiSceneHandles;
      const shadowLights: THREE.DirectionalLight[] = [];
      const syncRendererQuality = () => {
        const hasEnvMap = qualityCtrl.state.enableEnvMap;
        const isEco = qualityCtrl.getPreset() === 'eco';
        hasEnvMapRef.current = hasEnvMap;
        isEcoRef.current = isEco;
        renderer.setPixelRatio(
          getCappedPixelRatio(qualityCtrl.state.maxPixelRatio, isSoftwareGl)
        );
        applyDirectionalShadowQuality(
          renderer,
          shadowLights,
          qualityCtrl.state.shadowMode,
          isSoftwareGl
        );
        renderer.toneMappingExposure = isEco
          ? hasEnvMap
            ? 1.14
            : 1.24
          : hasEnvMap
            ? 1.08
            : 1.2;
        scene.environment = hasEnvMap ? ensureEnvRT()?.texture ?? null : null;
        sceneHandlesRef.current?.applyLighting(
          lightingRef.current,
          scene,
          hasEnvMap,
          isEco
        );
      };

      try {
        handles = buildMasjidNabawiScene(renderer, isSoftwareGl);
        scene.add(handles.root);
        handles.applyLighting(
          lightingRef.current,
          scene,
          qualityCtrl.state.enableEnvMap,
          qualityCtrl.getPreset() === 'eco'
        );
        handles.setUmbrellasTargetOpen(umbrellasOpenRef.current, true);
        handles.setSlidingDomesTargetOpen(domesOpenRef.current);
        handles.setPrayerSyncMode('individual');
        if (handles.sunLight) shadowLights.push(handles.sunLight);
        sceneHandlesRef.current = handles;
        syncRendererQuality();
        applyQualityPresetRef.current = (nextPreset) => {
          qualityCtrl.setPreset(nextPreset);
          syncRendererQuality();
          markActive();
        };
        bumpActivityRef.current = markActive;
      } catch (err) {
        console.error('Failed to build Masjid an-Nabawi 3D scene:', err);
        controls.removeEventListener('start', onControlStart);
        controls.removeEventListener('change', markActive);
        controls.dispose();
        disposeSceneResources(scene, envRT ? [envRT] : [], renderer);
        clearNabawiTextureCache();
        renderer.dispose();
        setWebglError(true);
        return;
      }

      const unsubMadinahLivePrayer = handles.madinahLivePrayer.subscribe((snap) => {
        setMadinahLivePrayerSnap(snap);
      });

      const gateRaycaster = new THREE.Raycaster();
      gateRaycaster.layers.set(1);
      const pointerNdc = new THREE.Vector2();
      const activePointers = new Set<number>();
      const activePointerCoords = new Map<number, { x: number; y: number }>();

      let pinchPrevDist = 0;
      let pinchFocusActive = false;
      let pinchTargetSteerPulse = 0;
      let zoomInPushPulse = 0;
      let isZoomingInInput = false;
      let isZoomingOutInput = false;

      const raycastPinchPointToTarget = (clientX: number, clientY: number): boolean => {
        if (modeRef.current !== 'orbit') return false;
        const rect = renderer.domElement.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return false;
        _pinchNdc.set(
          ((clientX - rect.left) / rect.width) * 2 - 1,
          -((clientY - rect.top) / rect.height) * 2 + 1
        );
        _pinchRaycaster.layers.set(0);
        _pinchRaycaster.setFromCamera(_pinchNdc, camera);
        const hitDist = handles.raycastStructure(
          _pinchRaycaster.ray.origin,
          _pinchRaycaster.ray.direction,
          0.4,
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
        return false;
      };

      let pointerDownXY = {
        x: 0,
        y: 0,
        time: 0,
        onCanvas: false,
        pointerId: -1,
        hadMultiTouch: false,
      };

      const onPointerDown = (e: PointerEvent) => {
        markActive();
        activePointers.add(e.pointerId);
        activePointerCoords.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (activePointers.size > 1) {
          pointerDownXY.hadMultiTouch = true;
          if (activePointerCoords.size === 2 && modeRef.current === 'orbit') {
            const pts = Array.from(activePointerCoords.values());
            pinchPrevDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
            pinchTargetSteerPulse = 0;
            zoomInPushPulse = 0;
            isZoomingInInput = false;
            isZoomingOutInput = false;
            pinchFocusActive = raycastPinchPointToTarget(
              (pts[0].x + pts[1].x) * 0.5,
              (pts[0].y + pts[1].y) * 0.5
            );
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
        };
        if (modeRef.current === 'walk') {
          camAnimRef.current.active = false;
          walkStateRef.current.looking = true;
          walkStateRef.current.lookPointerId = e.pointerId;
          walkStateRef.current.lastPointerX = e.clientX;
          walkStateRef.current.lastPointerY = e.clientY;
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        if (activePointers.size > 0 || walkStateRef.current.looking) {
          markActive();
        }
        if (activePointerCoords.has(e.pointerId)) {
          activePointerCoords.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }
        if (activePointerCoords.size === 2 && modeRef.current === 'orbit') {
          const pts = Array.from(activePointerCoords.values());
          const curDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          if (pinchPrevDist > 0) {
            const deltaDist = curDist - pinchPrevDist;
            const normScale = Math.max(
              110,
              Math.min(container.clientWidth || 360, container.clientHeight || 640) * 0.28
            );
            if (deltaDist > 0.35) {
              const gain = (deltaDist / normScale) * 0.55;
              pinchTargetSteerPulse = Math.min(1.0, pinchTargetSteerPulse + gain);
              zoomInPushPulse = Math.min(1.0, zoomInPushPulse + gain);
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
        if (
          modeRef.current === 'walk' &&
          walkStateRef.current.looking &&
          walkStateRef.current.lookPointerId === e.pointerId
        ) {
          const dx = e.clientX - walkStateRef.current.lastPointerX;
          const dy = e.clientY - walkStateRef.current.lastPointerY;
          walkStateRef.current.lastPointerX = e.clientX;
          walkStateRef.current.lastPointerY = e.clientY;
          walkStateRef.current.yaw -= dx * 0.0045;
          walkStateRef.current.pitch = THREE.MathUtils.clamp(
            walkStateRef.current.pitch - dy * 0.0038,
            -0.95,
            1.05
          );
        }
      };

      const onPointerCancel = (e: PointerEvent) => {
        activePointers.delete(e.pointerId);
        activePointerCoords.delete(e.pointerId);
        if (activePointerCoords.size < 2) {
          pinchPrevDist = 0;
          pinchFocusActive = false;
          isZoomingInInput = false;
          isZoomingOutInput = false;
        }
        if (walkStateRef.current.lookPointerId === e.pointerId) {
          walkStateRef.current.looking = false;
          walkStateRef.current.lookPointerId = null;
        }
        if (e.pointerId === pointerDownXY.pointerId) pointerDownXY.onCanvas = false;
      };

      const onWheel = (e: WheelEvent) => {
        markActive();
        if (modeRef.current === 'orbit') {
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
        if (activePointerCoords.size < 2) {
          pinchPrevDist = 0;
          pinchFocusActive = false;
          isZoomingInInput = false;
          isZoomingOutInput = false;
        }
        if (walkStateRef.current.lookPointerId === e.pointerId) {
          walkStateRef.current.looking = false;
          walkStateRef.current.lookPointerId = null;
        }
        if (!pointerDownXY.onCanvas || e.pointerId !== pointerDownXY.pointerId) return;
        pointerDownXY.onCanvas = false;
        if (pointerDownXY.hadMultiTouch) return;

        const dist = Math.hypot(e.clientX - pointerDownXY.x, e.clientY - pointerDownXY.y);
        const dt = performance.now() - pointerDownXY.time;
        if (dist >= 10 || dt >= 350) return;

        // If cards are currently hidden, any tap on the screen brings all cards back
        if (!hudVisibleRef.current) {
          setHudVisible(true);
          return;
        }

        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        gateRaycaster.setFromCamera(pointerNdc, camera);
        const hits = gateRaycaster.intersectObjects(handles.gateHitboxes, false);
        if (hits.length > 0) {
          const gateId = hits[0].object.userData?.gateId;
          const gate = NABAWI_GATES.find((g) => g.id === gateId);
          if (gate && gate.id !== selectedGateIdRef.current) {
            handleSelectGate(gate);
            return;
          }
        }

        // Clean tap on screen toggles all cards off
        setHudVisible(false);
      };

      const onKeyDown = (e: KeyboardEvent) => {
        markActive();
        walkStateRef.current.keys[e.code] = true;
      };
      const onKeyUp = (e: KeyboardEvent) => {
        walkStateRef.current.keys[e.code] = false;
      };
      const onContextLost = (e: Event) => {
        e.preventDefault();
        setWebglError(true);
      };
      const onContextRestored = () => {
        markActive();
        setWebglError(false);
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
      const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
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
      let pendingDelta = 0;
      let lastDrawMs = 0;

      const commitPins = (nextPins: ProjectedPin[]) => {
        const nextKey = nextPins.map((p) => `${p.id}:${p.label}`).join('|');
        if (nextKey === lastPinsKeyRef.current) {
          for (let i = 0; i < nextPins.length; i++) {
            const p = nextPins[i];
            const el = pinElsRef.current[p.id];
            if (el) {
              el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
            }
          }
        } else {
          lastPinsKeyRef.current = nextKey;
          setPins(nextPins);
        }
      };

      const projectLabels = (nowMs: number) => {
        if (nowMs - lastPinUpdate < 80) return;
        lastPinUpdate = nowMs;

        if (!showLabelsRef.current) {
          if (lastPinsKeyRef.current !== '') {
            lastPinsKeyRef.current = '';
            setPins([]);
          }
          lastPinContextKey = 'hidden';
          return;
        }

        const w = container.clientWidth || window.innerWidth;
        const h = container.clientHeight || window.innerHeight;
        const pinCtxKey = `${showLabelsRef.current ? 1 : 0}|${w}x${h}`;
        const camStatic =
          pinCtxKey === lastPinContextKey &&
          Math.abs(camera.position.x - lastPinCamX) < 0.08 &&
          Math.abs(camera.position.y - lastPinCamY) < 0.08 &&
          Math.abs(camera.position.z - lastPinCamZ) < 0.08 &&
          Math.abs(camera.quaternion.x - lastPinQx) < 0.002 &&
          Math.abs(camera.quaternion.y - lastPinQy) < 0.002 &&
          Math.abs(camera.quaternion.z - lastPinQz) < 0.002 &&
          Math.abs(camera.quaternion.w - lastPinQw) < 0.002;
        if (camStatic) return;

        lastPinContextKey = pinCtxKey;
        lastPinCamX = camera.position.x;
        lastPinCamY = camera.position.y;
        lastPinCamZ = camera.position.z;
        lastPinQx = camera.quaternion.x;
        lastPinQy = camera.quaternion.y;
        lastPinQz = camera.quaternion.z;
        lastPinQw = camera.quaternion.w;

        const nextPins: ProjectedPin[] = [];
        for (let i = 1; i < NABAWI_LANDMARKS.length; i++) {
          const lm = NABAWI_LANDMARKS[i];
          _visTestVec.set(lm.position[0], lm.position[1], lm.position[2]);
          const dist = camera.position.distanceTo(_visTestVec);
          if (dist > 380) continue;
          if (!handles.isWorldPointVisible(camera.position, _visTestVec, 2.2)) continue;
          _projVec.copy(_visTestVec).project(camera);
          if (_projVec.z > 1 || _projVec.z < -1) continue;
          const sx = ((_projVec.x + 1) / 2) * w;
          const sy = ((-_projVec.y + 1) / 2) * h;
          if (sx < 28 || sx > w - 28 || sy < 62 || sy > h - 140) continue;
          nextPins.push({
            id: lm.id,
            label: isEn ? lm.nameEn : lm.nameAr,
            x: sx,
            y: sy,
            kind: 'landmark',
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

      let lastOrbitProbeX = NaN;
      let lastOrbitProbeY = NaN;
      let lastOrbitProbeZ = NaN;
      let lastWalkProbeX = NaN;
      let lastWalkProbeZ = NaN;

      const tick = () => {
        if (disposed) return;
        const frameDt = Math.min(clock.getDelta(), 0.08);
        pendingDelta += frameDt;
        const nowMs = performance.now();

        const wsCheck = walkStateRef.current;
        const isWalkingNow =
          modeRef.current === 'walk' &&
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

        const umbAnimating =
          Math.abs(handles.getUmbrellaOpenFactor() - (umbrellasOpenRef.current ? 1 : 0)) > 0.002;
        const domesAnimating =
          Math.abs(handles.getSlidingDomesOpenFactor() - (domesOpenRef.current ? 1 : 0)) > 0.002;
        const liveCongSnap = handles.madinahLivePrayer.getSnapshot();
        const isCongregationAnimating = Boolean(
          liveCongSnap?.active &&
            !(liveCongSnap.isPreview && liveCongSnap.previewPaused) &&
            !liveCongSnap.isStaticHold
        );
        const isIdlePaused =
          !isSoftwareGl &&
          !umbAnimating &&
          !domesAnimating &&
          !isCongregationAnimating &&
          !camAnimRef.current.active &&
          !isWalkingNow &&
          activePointers.size === 0 &&
          nowMs - lastInteractionMs > 650;

        const isCamInside =
          isInsideNabawiFootprint(camera.position.x, camera.position.z, 2.0) &&
          camera.position.y < 14.5;
        const fpsCap = qualityCtrl.state.targetFpsCap;
        const minIntervalMs = isIdlePaused
          ? isCamInside
            ? 33
            : 48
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

        // Smooth camera preset glide
        if (camAnimRef.current.active) {
          const lambda = 6.5;
          camera.position.x = THREE.MathUtils.damp(
            camera.position.x,
            camAnimRef.current.pos.x,
            lambda,
            delta
          );
          camera.position.y = THREE.MathUtils.damp(
            camera.position.y,
            camAnimRef.current.pos.y,
            lambda,
            delta
          );
          camera.position.z = THREE.MathUtils.damp(
            camera.position.z,
            camAnimRef.current.pos.z,
            lambda,
            delta
          );
          controls.target.x = THREE.MathUtils.damp(
            controls.target.x,
            camAnimRef.current.target.x,
            lambda,
            delta
          );
          controls.target.y = THREE.MathUtils.damp(
            controls.target.y,
            camAnimRef.current.target.y,
            lambda,
            delta
          );
          controls.target.z = THREE.MathUtils.damp(
            controls.target.z,
            camAnimRef.current.target.z,
            lambda,
            delta
          );
          if (
            camera.position.distanceTo(camAnimRef.current.pos) < 0.25 &&
            controls.target.distanceTo(camAnimRef.current.target) < 0.25
          ) {
            camAnimRef.current.active = false;
          }
        }

        if (modeRef.current === 'orbit') {
          if (!camAnimRef.current.active) {
            camera.getWorldDirection(_camForwardVec).normalize();

            // Dynamic Zoom-to-Point steering
            if (pinchFocusActive && pinchTargetSteerPulse > 0.0005 && !isZoomingOutInput) {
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
              const desiredPush = Math.min(2.8, zoomInPushPulse * 11.0);
              _pushDirVec.copy(_camForwardVec);
              if (camera.position.y <= CAM_MIN_FLOOR_Y + 0.05 && _pushDirVec.y < 0) {
                _pushDirVec.y = 0;
                if (_pushDirVec.lengthSq() > 0.04) _pushDirVec.normalize();
                else _pushDirVec.set(0, 0, 0);
              }
              if (_pushDirVec.lengthSq() > 0.5) {
                const frontHitDist = handles.raycastStructure(
                  camera.position,
                  _pushDirVec,
                  0.05,
                  CAM_WALL_CLEARANCE + desiredPush + 0.4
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
          const prevDist = camera.position.distanceTo(controls.target);
          controls.update();

          // Swept + Multi-Directional + Analytical 1.2m Collision Shield (zero clipping into Hujrah/columns/walls/plinths)
          if (!camAnimRef.current.active) {
            camera.getWorldDirection(_camForwardVec).normalize();
            _camMoveVec.subVectors(camera.position, _prevCamPos);
            const moveLen = _camMoveVec.length();
            const forwardTravel = _camMoveVec.dot(_camForwardVec);
            const movedCloser = camera.position.distanceTo(controls.target) < prevDist - 0.0005;
            let clamped = false;

            // 1) Swept displacement check along actual camera travel vector (catches orbit swings, pans, & zoom in/out)
            if (moveLen > 0.0005) {
              _sweepDir.copy(_camMoveVec).divideScalar(moveLen);
              const sweptHit = handles.raycastStructure(
                _prevCamPos,
                _sweepDir,
                0.05,
                moveLen + CAM_WALL_CLEARANCE + 0.15
              );
              if (sweptHit < moveLen + CAM_WALL_CLEARANCE) {
                const safeDist = Math.max(0, sweptHit - CAM_WALL_CLEARANCE);
                camera.position.copy(_prevCamPos).addScaledVector(_sweepDir, safeDist);
                clamped = true;
              }
            }

            // 2) Directional forward/backward check along view ray
            if ((forwardTravel > 0.0005 || movedCloser || isZoomingInInput) && !isZoomingOutInput) {
              const nowHit = handles.raycastStructure(
                camera.position,
                _camForwardVec,
                0.05,
                CAM_WALL_CLEARANCE
              );
              if (nowHit < CAM_WALL_CLEARANCE) {
                camera.position.addScaledVector(_camForwardVec, -(CAM_WALL_CLEARANCE - nowHit));
                clamped = true;
              }
            }

            // 3) Strict 1.0m Interior Geometric + 8-Direction Radial Raycast Envelope for columns, Minbar, Dikkah, Hujrah & walls
            if (
              camera.position.y < NABAWI_DIMENSIONS.roofHeight - 0.15 &&
              isInsideNabawiFootprint(camera.position.x, camera.position.z, -0.5)
            ) {
              const resolved = handles.resolveWalkCollision(
                camera.position.x,
                camera.position.z,
                CAM_WALL_CLEARANCE,
                _camOffsetVec
              );
              if (
                Math.abs(resolved.x - camera.position.x) > 1e-4 ||
                Math.abs(resolved.z - camera.position.z) > 1e-4
              ) {
                camera.position.x = resolved.x;
                camera.position.z = resolved.z;
                clamped = true;
              }

              // 8-direction (cardinal + diagonal) radial proximity raycasts at dual interior heights (skip when stationary)
              const orbitProbeMoved =
                !Number.isFinite(lastOrbitProbeX) ||
                Math.abs(camera.position.x - lastOrbitProbeX) > 0.002 ||
                Math.abs(camera.position.y - lastOrbitProbeY) > 0.002 ||
                Math.abs(camera.position.z - lastOrbitProbeZ) > 0.002;
              if (orbitProbeMoved) {
                const diag = Math.SQRT1_2;
                const probeHeights =
                  camera.position.y > 1.85
                    ? [THREE.MathUtils.clamp(camera.position.y, 1.3, 5.0), 1.35]
                    : [THREE.MathUtils.clamp(camera.position.y, 1.3, 5.0)];
                for (const py of probeHeights) {
                  _probeOrigin.set(camera.position.x, py, camera.position.z);
                  for (let dIdx = 0; dIdx < 8; dIdx++) {
                    if (dIdx === 0) _probeDir.set(1, 0, 0);
                    else if (dIdx === 1) _probeDir.set(-1, 0, 0);
                    else if (dIdx === 2) _probeDir.set(0, 0, 1);
                    else if (dIdx === 3) _probeDir.set(0, 0, -1);
                    else if (dIdx === 4) _probeDir.set(diag, 0, diag);
                    else if (dIdx === 5) _probeDir.set(-diag, 0, diag);
                    else if (dIdx === 6) _probeDir.set(diag, 0, -diag);
                    else _probeDir.set(-diag, 0, -diag);
                    const rHit = handles.raycastStructure(_probeOrigin, _probeDir, 0.05, CAM_WALL_CLEARANCE);
                    if (rHit < CAM_WALL_CLEARANCE) {
                      camera.position.addScaledVector(_probeDir, -(CAM_WALL_CLEARANCE - rHit));
                      _probeOrigin.set(camera.position.x, py, camera.position.z);
                      clamped = true;
                    }
                  }
                }
                lastOrbitProbeX = camera.position.x;
                lastOrbitProbeY = camera.position.y;
                lastOrbitProbeZ = camera.position.z;
              }
            }

            if (clamped) {
              zoomInPushPulse = 0;
              pinchTargetSteerPulse = 0;
              camera.lookAt(controls.target);
            }

            if (camera.position.y < CAM_MIN_FLOOR_Y) {
              camera.position.y = CAM_MIN_FLOOR_Y;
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
          // First-Person Walk Mode (Joystick + WASD/Arrows) with strict 1.2m obstacle clearance
          const ws = walkStateRef.current;
          const keyFwd =
            (ws.keys['KeyW'] || ws.keys['ArrowUp'] ? 1 : 0) -
            (ws.keys['KeyS'] || ws.keys['ArrowDown'] ? 1 : 0);
          const keySide =
            (ws.keys['KeyD'] || ws.keys['ArrowRight'] ? 1 : 0) -
            (ws.keys['KeyA'] || ws.keys['ArrowLeft'] ? 1 : 0);
          const moveFwd = THREE.MathUtils.clamp(ws.joyY + keyFwd, -1, 1);
          const moveSide = THREE.MathUtils.clamp(ws.joyX + keySide, -1, 1);

          if (!camAnimRef.current.active) {
            const isMovingWalk = Math.abs(moveFwd) > 0.04 || Math.abs(moveSide) > 0.04;
            let walkHeadingYaw = ws.yaw + Math.PI;
            if (isMovingWalk) {
              const speed = 16 * delta;
              _walkForward.set(-Math.sin(ws.yaw), 0, -Math.cos(ws.yaw)).normalize();
              _walkRight.set(Math.cos(ws.yaw), 0, -Math.sin(ws.yaw)).normalize();

              const rawStepDx = (_walkForward.x * moveFwd + _walkRight.x * moveSide) * speed;
              const rawStepDz = (_walkForward.z * moveFwd + _walkRight.z * moveSide) * speed;
              const steered = handles.steerManualWalk(
                camera.position.x,
                camera.position.y - 2.25,
                camera.position.z,
                rawStepDx,
                rawStepDz,
                0.56,
                delta
              );
              const stepDx = steered.dx;
              const stepDz = steered.dz;
              const stepDist = Math.hypot(stepDx, stepDz);
              walkHeadingYaw = Math.atan2(stepDist > 1e-4 ? stepDx : rawStepDx, stepDist > 1e-4 ? stepDz : rawStepDz);
              const subSteps = Math.max(
                1,
                Math.min(5, Math.ceil(stepDist / 0.35))
              );
              let curX = camera.position.x;
              let curZ = camera.position.z;
              for (let s = 0; s < subSteps; s++) {
                const resolved = handles.resolveWalkCollision(
                  curX + stepDx / subSteps,
                  curZ + stepDz / subSteps,
                  CAM_WALL_CLEARANCE,
                  _camOffsetVec
                );
                curX = resolved.x;
                curZ = resolved.z;
              }
              camera.position.x = curX;
              camera.position.z = curZ;
            }
            const resolvedFloor = handles.resolveWalkCollision(
              camera.position.x,
              camera.position.z,
              CAM_WALL_CLEARANCE,
              _camOffsetVec
            );
            camera.position.x = resolvedFloor.x;
            camera.position.z = resolvedFloor.z;

            // 8-direction (cardinal + diagonal) mesh raycast guard at waist & eye heights (skip when stationary)
            const walkProbeMoved =
              isMovingWalk ||
              !Number.isFinite(lastWalkProbeX) ||
              Math.abs(camera.position.x - lastWalkProbeX) > 0.002 ||
              Math.abs(camera.position.z - lastWalkProbeZ) > 0.002;
            if (walkProbeMoved) {
              const diagWalk = Math.SQRT1_2;
              for (const hOff of [1.15, 1.95]) {
                _probeOrigin.set(camera.position.x, resolvedFloor.y + hOff, camera.position.z);
                for (let dIdx = 0; dIdx < 8; dIdx++) {
                  if (dIdx === 0) _probeDir.set(1, 0, 0);
                  else if (dIdx === 1) _probeDir.set(-1, 0, 0);
                  else if (dIdx === 2) _probeDir.set(0, 0, 1);
                  else if (dIdx === 3) _probeDir.set(0, 0, -1);
                  else if (dIdx === 4) _probeDir.set(diagWalk, 0, diagWalk);
                  else if (dIdx === 5) _probeDir.set(-diagWalk, 0, diagWalk);
                  else if (dIdx === 6) _probeDir.set(diagWalk, 0, -diagWalk);
                  else _probeDir.set(-diagWalk, 0, -diagWalk);
                  const rHit = handles.raycastStructure(_probeOrigin, _probeDir, 0.05, CAM_WALL_CLEARANCE);
                  if (rHit < CAM_WALL_CLEARANCE) {
                    camera.position.addScaledVector(_probeDir, -(CAM_WALL_CLEARANCE - rHit));
                    _probeOrigin.set(camera.position.x, resolvedFloor.y + hOff, camera.position.z);
                  }
                }
              }
              lastWalkProbeX = camera.position.x;
              lastWalkProbeZ = camera.position.z;
            }

            handles.setManualWalkPlayer(
              true,
              isMovingWalk,
              camera.position.x,
              resolvedFloor.y,
              camera.position.z,
              walkHeadingYaw,
              0.58
            );

            camera.position.y = THREE.MathUtils.damp(
              camera.position.y,
              resolvedFloor.y + 2.25,
              8,
              delta
            );
            const lookDist = 12;
            const cosP = Math.cos(ws.pitch);
            camera.lookAt(
              camera.position.x - Math.sin(ws.yaw) * cosP * lookDist,
              camera.position.y + Math.sin(ws.pitch) * lookDist,
              camera.position.z - Math.cos(ws.yaw) * cosP * lookDist
            );
          } else {
            handles.setManualWalkPlayer(false, false, 0, 0, 0, 0);
          }
        }

        handles.update(elapsed, delta, camera.position, camera, qualityCtrl.state);
        renderer.render(scene, camera);
        projectLabels(nowMs);

        if (!markedReady) {
          markedReady = true;
          setSceneReady(true);
        }

        if (isSoftwareGl) afterDraw(tick);
        else frameId = requestAnimationFrame(tick);
      };

      cleanupScene = () => {
        disposed = true;
        applyQualityPresetRef.current = null;
        bumpActivityRef.current = null;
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
        unsubMadinahLivePrayer?.();
        handles.dispose();
        disposeSceneResources(scene, envRT ? [envRT] : [], renderer);
        clearNabawiTextureCache();
        renderer.dispose();
        container.innerHTML = '';
      };

      const startLoopAfterCompile = () => {
        if (outerDisposed || disposed) return;
        if (isSoftwareGl) frameId = window.setTimeout(tick, 16);
        else tick();
      };

      // Shader Pre-warming for smooth Zero-FPS-Drop entrance
      if (!isSoftwareGl) {
        controls.update();
        const compileAsync = (
          renderer as unknown as {
            compileAsync?: (s: THREE.Scene, c: THREE.Camera) => Promise<void>;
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
  }, [isEn, handleSelectGate]);

  // Joystick handlers
  const updateJoystickFromEvent = (clientX: number, clientY: number) => {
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
  };

  const resetJoystick = () => {
    setJoystickKnob({ x: 0, y: 0 });
    walkStateRef.current.joyX = 0;
    walkStateRef.current.joyY = 0;
  };

  const handleToggleMadinahLiveAuto = useCallback(() => {
    const h = sceneHandlesRef.current?.madinahLivePrayer;
    if (!h) return;
    const cur = h.getSnapshot();
    h.setAutoLiveEnabled(!cur.autoLiveEnabled);
    bumpActivityRef.current?.();
  }, []);

  const handleToggleMadinahAudioMute = useCallback(() => {
    const h = sceneHandlesRef.current?.madinahLivePrayer;
    if (!h) return;
    h.toggleAudioMute();
    bumpActivityRef.current?.();
  }, []);

  const handleUnlockMadinahAudio = useCallback((forceUnmute = false) => {
    const h = sceneHandlesRef.current?.madinahLivePrayer;
    if (!h) return;
    h.unlockAudio(forceUnmute);
    bumpActivityRef.current?.();
  }, []);

  const surfaceHudBg = getSurfaceHudBg(s3d.isBlackTheme);

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none bg-[#0b1220]"
      dir={isRTL ? 'rtl' : 'ltr'}
      onPointerUpCapture={() => {
        if (!madinahLivePrayerSnap?.audioMuted) {
          handleUnlockMadinahAudio(false);
        }
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (!madinahLivePrayerSnap?.audioMuted) {
          handleUnlockMadinahAudio(false);
        }
      }}
    >
      {/* Isolated WebGL Canvas */}
      <div
        ref={mountRef}
        className="absolute inset-0 w-full h-full"
        style={{ touchAction: 'none' }}
      />

      {/* Loading State Overlay */}
      {!sceneReady && !webglError && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-[#0b1220] text-white px-6 text-center gap-3">
          <div className="w-10 h-10 rounded-full border-4 border-amber-400/25 border-t-amber-400 animate-spin" />
          <p className="text-sm font-extrabold text-amber-200">
            {isEn
              ? 'Loading 3D Al-Masjid an-Nabawi…'
              : 'جارٍ تجهيز مجسم المسجد النبوي الشريف…'}
          </p>
        </div>
      )}

      {/* WebGL Error Fallback */}
      {webglError && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-[#0b1220] text-white p-6 text-center gap-4">
          <p className="text-sm font-extrabold text-amber-300">
            {isEn
              ? 'Could not initialize 3D graphics on this device.'
              : 'تعذّر تشغيل العرض ثلاثي الأبعاد على هذا الجهاز.'}
          </p>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 border border-amber-300 text-xs font-extrabold cursor-pointer"
            >
              {isEn ? 'Return' : 'العودة'}
            </button>
          )}
        </div>
      )}

      {/* Projected 3D Landmark Pins */}
      {sceneReady &&
        hudVisible &&
        showLabels &&
        pins.map((p) => {
          const isSelected = selectedLandmark?.id === p.id;
          return (
            <button
              key={p.id}
              ref={(el) => {
                pinElsRef.current[p.id] = el;
              }}
              type="button"
              onClick={() => {
                const lm = NABAWI_LANDMARKS.find((item) => item.id === p.id);
                if (lm) handleSelectLandmark(lm);
              }}
              style={{
                transform: `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -100%)`,
                backgroundColor: isSelected ? '#fbbf24' : surfaceHudBg,
                color: isSelected ? '#0f172a' : '#ffffff',
                borderColor: isSelected ? '#fde68a' : 'rgba(255,255,255,0.22)',
              }}
              className="absolute top-0 left-0 z-10 px-2.5 py-1 rounded-xl text-[10.5px] font-extrabold border whitespace-nowrap shadow-lg cursor-pointer transition-colors"
            >
              {p.label}
            </button>
          );
        })}

      {/* Live Madinah Grand Congregation Status & Preview Controls */}
      {sceneReady && hudVisible && (
        <NabawiLivePrayerOverlay
          isEn={isEn}
          surfaceHudBg={surfaceHudBg}
          snapshot={madinahLivePrayerSnap}
          hasTopLandmarkBanner={Boolean(
            !(madinahLivePrayerSnap?.autoLiveEnabled && madinahLivePrayerSnap?.active) &&
              (selectedGate || (selectedLandmark && selectedLandmark.id !== 'exterior-overview'))
          )}
          dockExpanded={hudVisible}
          onToggleMute={handleToggleMadinahAudioMute}
          onUnlockAudio={() => handleUnlockMadinahAudio(true)}
        />
      )}

      {/* Selected Landmark / Gate Sharia & Historical Info Card */}
      {sceneReady &&
        hudVisible &&
        !(madinahLivePrayerSnap?.autoLiveEnabled && madinahLivePrayerSnap?.active) &&
        (selectedGate || (selectedLandmark && selectedLandmark.id !== 'exterior-overview')) && (
          <div className={HUD_TOP_WRAPPER} style={HUD_TOP_STYLE}>
            <div
              className={`${HUD_CARD_SHELL} max-w-2xl max-h-[42vh] overflow-y-auto px-3.5 py-2.5 flex items-start justify-between gap-2.5`}
              style={{ backgroundColor: surfaceHudBg }}
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="text-xs sm:text-sm font-extrabold text-amber-300">
                  {selectedGate
                    ? isEn
                      ? `${selectedGate.nameEn} · Gate ${selectedGate.number}`
                      : `${selectedGate.nameAr} · باب رقم ${selectedGate.number}`
                    : isEn
                      ? selectedLandmark!.nameEn
                      : selectedLandmark!.nameAr}
                </div>
                <p className="text-[11px] sm:text-xs text-slate-200 leading-relaxed font-semibold">
                  {selectedGate
                    ? isEn
                      ? selectedGate.descriptionEn
                      : selectedGate.descriptionAr
                    : isEn
                      ? selectedLandmark!.descriptionEn
                      : selectedLandmark!.descriptionAr}
                </p>

                {!selectedGate &&
                  selectedLandmark &&
                  ((isEn ? selectedLandmark.infoSectionsEn : selectedLandmark.infoSectionsAr)
                    ?.length ?? 0) > 0 && (
                    <div className={`space-y-1 ${HUD_SUBPANEL} px-2.5 py-2`}>
                      {(isEn
                        ? selectedLandmark.infoSectionsEn!
                        : selectedLandmark.infoSectionsAr!
                      ).map((sec) => (
                        <div key={sec.label} className="text-[11px] sm:text-xs leading-snug text-slate-100">
                          <span className="font-extrabold text-amber-200 me-1">{sec.label}</span>
                          <span>{sec.text}</span>
                        </div>
                      ))}
                    </div>
                  )}

                {selectedLandmark?.ritualNoteAr && (
                  <p className="text-[11px] font-bold text-amber-200 leading-snug">
                    {isEn ? selectedLandmark.ritualNoteEn : selectedLandmark.ritualNoteAr}
                  </p>
                )}

              </div>

              <button
                type="button"
                onClick={() => {
                  setSelectedGate(null);
                  setSelectedLandmark(null);
                  sceneHandlesRef.current?.setHighlightGate(null);
                }}
                className={HUD_CIRCLE_BTN}
                aria-label={isEn ? 'Close' : 'إغلاق'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

      {/* Virtual Touch Joystick in First-Person Walk Mode */}
      {sceneReady && mode === 'walk' && (
        <div
          className={`absolute z-20 flex flex-col items-center gap-1.5 ${
            isRTL ? 'right-4' : 'left-4'
          }`}
          style={{
            bottom: hudVisible ? '185px' : '24px',
            transition: 'bottom 200ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <div
            ref={joystickBaseRef}
            onPointerDown={(e) => {
              e.stopPropagation();
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              updateJoystickFromEvent(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (e.buttons === 0 && e.pointerType === 'mouse') return;
              if (walkStateRef.current.lookPointerId === e.pointerId) return;
              if (
                Math.abs(walkStateRef.current.joyX) > 0 ||
                Math.abs(walkStateRef.current.joyY) > 0 ||
                e.pressure > 0
              ) {
                updateJoystickFromEvent(e.clientX, e.clientY);
              }
            }}
            onPointerUp={resetJoystick}
            onPointerCancel={resetJoystick}
            className="w-24 h-24 rounded-full border-2 border-white/25 flex items-center justify-center relative touch-none cursor-grab active:cursor-grabbing"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.65)' }}
          >
            <div
              className="w-10 h-10 rounded-full bg-amber-400 shadow-md border-2 border-white pointer-events-none"
              style={{
                transform: `translate3d(${joystickKnob.x}px, ${joystickKnob.y}px, 0)`,
              }}
            />
          </div>
          <span className="text-[10px] font-bold text-white/90 bg-black/55 px-2 py-0.5 rounded-md">
            {isEn ? 'Move · Drag screen to look' : 'تحرك بالدائرة · اسحب الشاشة للالتفات'}
          </span>
        </div>
      )}

      {/* Bottom Interactive Explorer Dock */}
      {sceneReady && hudVisible && (
        <div className={HUD_BOTTOM_WRAPPER} style={HUD_BOTTOM_STYLE}>
          <div
            className={`${HUD_CARD_SHELL} p-2.5 space-y-2`}
            style={{ backgroundColor: surfaceHudBg }}
          >
            {/* Tabs Row + Home icon button next to Settings */}
            <div className={HUD_TAB_TRACK}>
              <div className="grid grid-cols-3 gap-1 flex-1 min-w-0">
                <button
                  type="button"
                  onClick={() => setDockTab('landmarks')}
                  className={`${HUD_TAB_BTN_BASE} ${
                    dockTab === 'landmarks' ? HUD_TAB_BTN_ACTIVE : HUD_TAB_BTN_INACTIVE
                  }`}
                >
                  {isEn ? 'Landmarks' : 'المعالم'}
                </button>

                <button
                  type="button"
                  onClick={() => setDockTab('gates')}
                  className={`${HUD_TAB_BTN_BASE} ${
                    dockTab === 'gates' ? HUD_TAB_BTN_ACTIVE : HUD_TAB_BTN_INACTIVE
                  }`}
                >
                  {isEn ? 'Gates' : 'الأبواب'}
                </button>

                <button
                  type="button"
                  onClick={() => setDockTab('settings')}
                  className={`${HUD_TAB_BTN_BASE} ${
                    dockTab === 'settings' ? HUD_TAB_BTN_ACTIVE : HUD_TAB_BTN_INACTIVE
                  }`}
                >
                  {isEn ? 'Settings' : 'الإعدادات'}
                </button>
              </div>

              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className={HUD_CIRCLE_BTN}
                  title={isEn ? 'Return' : 'العودة'}
                  aria-label={isEn ? 'Return' : 'العودة'}
                >
                  <Home className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Landmarks Strip (Stage 5) */}
            {dockTab === 'landmarks' && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
                  {NABAWI_LANDMARKS.map((lm) => {
                    const isSel = selectedLandmark?.id === lm.id;
                    return (
                      <button
                        key={lm.id}
                        type="button"
                        onClick={() => handleSelectLandmark(lm)}
                        className={`px-3 py-1.5 rounded-xl text-[11.5px] whitespace-nowrap shrink-0 cursor-pointer transition-colors border ${
                          isSel ? HUD_BTN_ACTIVE : HUD_BTN_INACTIVE
                        }`}
                      >
                        {isEn ? lm.nameEn : lm.nameAr}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[10.5px] text-slate-300 text-center">
                  {mode === 'orbit'
                    ? isEn
                      ? '1 finger: Rotate 360° · Pinch: Zoom to point · Tap screen to hide/show cards'
                      : 'إصبع واحد: تدوير 360° · إصبعان: تقريب نحو النقطة · اضغط الشاشة لإخفاء/إظهار البطاقات'
                    : isEn
                      ? 'Joystick: Walk inside Rawdah & courtyards · Drag screen: Look around'
                      : 'الدائرة: مشي داخل الروضة والساحات · اسحب الشاشة للالتفات حولك'}
                </p>
              </div>
            )}

            {/* Major Gates Strip */}
            {dockTab === 'gates' && (
              <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
                {NABAWI_GATES.map((gate) => {
                  const isSel = selectedGate?.id === gate.id;
                  return (
                    <button
                      key={gate.id}
                      type="button"
                      onClick={() => handleSelectGate(gate)}
                      className={`px-3 py-1.5 rounded-xl text-[11px] whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                        isSel ? HUD_BTN_ACTIVE : HUD_BTN_INACTIVE
                      }`}
                    >
                      {isEn
                        ? `#${gate.number} ${gate.nameEn}`
                        : `#${gate.number} ${gate.nameAr}`}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Settings & Performance Strip */}
            {dockTab === 'settings' && (
              <div className="space-y-2 py-0.5">
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMode((m) => (m === 'orbit' ? 'walk' : 'orbit'))}
                    className={`py-2 px-2 rounded-xl text-[11px] text-center cursor-pointer transition-colors border ${
                      mode === 'walk' ? HUD_BTN_ACTIVE : HUD_BTN_INACTIVE
                    }`}
                  >
                    {mode === 'walk'
                      ? isEn
                        ? 'Walking ON'
                        : 'وضع المشي'
                      : isEn
                        ? 'Walk Mode'
                        : 'تجول مشياً'}
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleUmbrellas}
                    className={`py-2 px-2 rounded-xl text-[11px] text-center cursor-pointer transition-colors border ${
                      umbrellasOpen ? HUD_BTN_ACTIVE : HUD_BTN_INACTIVE
                    }`}
                  >
                    {umbrellasOpen
                      ? isEn
                        ? 'Close Umbrellas'
                        : 'إغلاق المظلات'
                      : isEn
                        ? 'Open Umbrellas'
                        : 'فتح المظلات'}
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleDomes}
                    className={`py-2 px-2 rounded-xl text-[11px] text-center cursor-pointer transition-colors border ${
                      domesOpen ? HUD_BTN_ACTIVE : HUD_BTN_INACTIVE
                    }`}
                  >
                    {domesOpen
                      ? isEn
                        ? 'Close 27 Domes'
                        : 'إغلاق القباب الـ ٢٧'
                      : isEn
                        ? 'Open 27 Domes'
                        : 'فتح القباب الـ ٢٧'}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setLighting((p) => (p === 'day' ? 'sunset' : p === 'sunset' ? 'night' : 'day'))
                    }
                    className={`py-2 px-2 rounded-xl text-[11px] text-center cursor-pointer transition-colors border ${HUD_BTN_INACTIVE}`}
                  >
                    {lighting === 'day'
                      ? isEn
                        ? 'Day'
                        : 'نهاري'
                      : lighting === 'sunset'
                        ? isEn
                          ? 'Sunset'
                          : 'غروب'
                        : isEn
                          ? 'Night'
                          : 'ليلي'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowLabels((v) => !v)}
                    className={`py-2 px-2 rounded-xl text-[11px] text-center cursor-pointer transition-colors border ${
                      showLabels ? HUD_BTN_ACTIVE : HUD_BTN_INACTIVE
                    }`}
                  >
                    {showLabels
                      ? isEn
                        ? 'Labels ON'
                        : 'المسميات ظاهرة'
                      : isEn
                        ? 'Labels OFF'
                        : 'المسميات مخفية'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedGate(null);
                      sceneHandlesRef.current?.setHighlightGate(null);
                      setMode('orbit');
                      handleSelectLandmark(NABAWI_LANDMARKS[0]);
                    }}
                    className={`py-2 px-2 rounded-xl text-[11px] text-center cursor-pointer transition-colors border ${HUD_BTN_INACTIVE}`}
                  >
                    {isEn ? 'Reset View' : 'إعادة العرض'}
                  </button>
                </div>

                {/* Live Madinah Grand Congregation */}
                {madinahLivePrayerSnap && (
                  <div className="pt-1.5 border-t border-white/10">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[11px] font-extrabold text-amber-200">
                        {isEn
                          ? 'Grand Congregation (Madinah Live)'
                          : 'صلاة الجماعة الكبرى (بث المدينة المباشر)'}
                      </span>
                      <button
                        type="button"
                        role="switch"
                        dir="ltr"
                        aria-checked={madinahLivePrayerSnap.autoLiveEnabled}
                        aria-label={
                          isEn
                            ? 'Grand Congregation Madinah Live'
                            : 'صلاة الجماعة الكبرى بث المدينة المباشر'
                        }
                        onClick={handleToggleMadinahLiveAuto}
                        className={`${HUD_SWITCH_TRACK_BASE} ${
                          madinahLivePrayerSnap.autoLiveEnabled
                            ? HUD_SWITCH_TRACK_ON
                            : HUD_SWITCH_TRACK_OFF
                        }`}
                      >
                        <span
                          className={`inline-block h-4.5 w-4.5 rounded-full bg-white shadow transition-transform ${
                            madinahLivePrayerSnap.autoLiveEnabled
                              ? 'translate-x-5'
                              : 'translate-x-0.5'
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                )}

                {/* Quality Selector */}
                <div className="pt-1 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold text-slate-200">
                    {isEn ? '3D Performance' : 'جودة الأداء والحرارة'}
                  </span>
                  <div className="flex items-center gap-1">
                    {QUALITY_PRESET_ORDER.map((preset) => {
                      const active = qualityPreset === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setQualityPreset(preset)}
                          className={`px-2.5 py-1 rounded-lg text-[10.5px] border cursor-pointer transition-colors ${
                            active ? HUD_BTN_ACTIVE : HUD_BTN_INACTIVE
                          }`}
                        >
                          {getQualityPresetLabel(preset, isEn)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default MasjidNabawi3DViewer;
