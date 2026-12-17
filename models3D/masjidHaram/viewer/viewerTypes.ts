import type React from 'react';
import type * as THREE from 'three';
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type {
  HaramGateDirection,
  HaramGateInfo,
  HaramLandmarkInfo,
  KaabaInteriorHotspot,
  TourExteriorLandmarkOrigin,
} from '../masjidHaram3DData';
import type {
  HaramSceneHandles,
  HeroCharacterType,
  LightingPreset,
  MakkahLivePrayerSnapshot,
} from '../masjidHaram3DScene';
import type { GraphicsQualityPreset } from '../../shared/performance/threePerformanceOptimizer';
import type { Calculator3DStyles } from '../../../utils/styles/calculator3DStyles';

export interface MasjidHaram3DViewerProps {
  s3d: Calculator3DStyles;
  onClose?: () => void;
  initialFocus?: 'exterior' | 'kaaba' | 'gates' | 'masa' | 'walk' | 'tour';
  tourOnly?: boolean;
}

export type ViewerMode = 'orbit' | 'walk';
export type DockTab = 'landmarks' | 'gates' | 'tour' | 'settings';
export type TourViewMode = 'overhead' | 'closeup';

export interface ProjectedPin {
  id: string;
  label: string;
  subLabel?: string;
  x: number;
  y: number;
  visible: boolean;
  kind: 'gate' | 'landmark';
  isMajor?: boolean;
  distance: number;
}

export interface TourRitualBanner {
  key: string;
  badgeAr: string;
  badgeEn: string;
  textAr: string;
  textEn?: string;
  repeatCount?: { current: number; total: number };
  tone: 'gold' | 'emerald';
}

export interface LiveLapBadge {
  kind: 'tawaf' | 'sai';
  lap: number;
}

export interface KaabaFadeState {
  active: boolean;
  mode: 'enter' | 'exit';
  elapsed: number;
  swapped: boolean;
}

export interface TourFadeTransitionState {
  phase: 'none' | 'fade-out' | 'hold' | 'fade-in';
  opacity: number;
  holdElapsed: number;
  fadeStartMs?: number;
  targetIdx: number;
  autoPlay: boolean | undefined;
  pendingCommit: boolean;
}

export interface InteriorCamState {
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
}

export interface CamAnimState {
  active: boolean;
  pos: THREE.Vector3;
  target: THREE.Vector3;
}

export interface TourFollowTrackState {
  active: boolean;
  key: string;
  camPos: THREE.Vector3;
  target: THREE.Vector3;
}

export interface WalkState {
  yaw: number;
  pitch: number;
  joyX: number;
  joyY: number;
  keys: Record<string, boolean>;
  looking: boolean;
  lastPointerX: number;
  lastPointerY: number;
  lookPointerId: number | null;
}

export interface HaramViewerMutableRefs {
  mountRef: React.RefObject<HTMLDivElement | null>;
  joystickBaseRef: React.RefObject<HTMLDivElement | null>;
  qualityMenuRef: React.RefObject<HTMLDivElement | null>;
  modeRef: React.MutableRefObject<ViewerMode>;
  lightingRef: React.MutableRefObject<LightingPreset>;
  dockTabRef: React.MutableRefObject<DockTab>;
  dockExpandedRef: React.MutableRefObject<boolean>;
  showLabelsRef: React.MutableRefObject<boolean>;
  showSurroundingLandmarksRef: React.MutableRefObject<boolean>;
  roofCutawayRef: React.MutableRefObject<number>;
  selectedGateRef: React.MutableRefObject<HaramGateInfo | null>;
  selectedLandmarkRef: React.MutableRefObject<HaramLandmarkInfo | null>;
  activeTourIdxRef: React.MutableRefObject<number>;
  tourPhaseRef: React.MutableRefObject<'choose-landmark' | 'active'>;
  tourViewModeRef: React.MutableRefObject<TourViewMode>;
  heroCharacterRef: React.MutableRefObject<HeroCharacterType>;
  selectedTourOriginRef: React.MutableRefObject<TourExteriorLandmarkOrigin | null>;
  tourDockVisibleRef: React.MutableRefObject<boolean>;
  tourPlayingRef: React.MutableRefObject<boolean>;
  tourSpeedRef: React.MutableRefObject<1 | 2 | 4>;
  tourProgressRef: React.MutableRefObject<number>;
  tourFollowCamRef: React.MutableRefObject<boolean>;
  tourCamDetachedRef: React.MutableRefObject<boolean>;
  gateRouteOriginRef: React.MutableRefObject<TourExteriorLandmarkOrigin | null>;
  gateRoutePlayingRef: React.MutableRefObject<boolean>;
  gateRouteFinishedRef: React.MutableRefObject<boolean>;
  gateRouteProgressRef: React.MutableRefObject<number>;
  gateRouteDurationRef: React.MutableRefObject<number>;
  sceneHandlesRef: React.MutableRefObject<HaramSceneHandles | null>;
  threeSceneRef: React.MutableRefObject<THREE.Scene | null>;
  cameraRef: React.MutableRefObject<THREE.PerspectiveCamera | null>;
  controlsRef: React.MutableRefObject<OrbitControls | null>;
  takbirBadgeRef: React.RefObject<HTMLDivElement | null>;
  heroBannerRef: React.RefObject<HTMLDivElement | null>;
  fadeOverlayRef: React.RefObject<HTMLDivElement | null>;
  progressBarFillRef: React.RefObject<HTMLDivElement | null>;
  pinElsRef: React.MutableRefObject<Record<string, HTMLButtonElement | null>>;
  lastPinsKeyRef: React.MutableRefObject<string>;
  tourBannerActiveRef: React.MutableRefObject<boolean>;
  tourBannerKeyRef: React.MutableRefObject<string>;
  showTahallulCardRef: React.MutableRefObject<boolean>;
  qualityPresetRef: React.MutableRefObject<GraphicsQualityPreset>;
  applyQualityPresetRef: React.MutableRefObject<((preset: GraphicsQualityPreset) => void) | null>;
  bumpActivityRef: React.MutableRefObject<(() => void) | null>;
  onCloseRef: React.MutableRefObject<(() => void) | undefined>;
  triggerSafeCloseRef: React.MutableRefObject<(fromPointerUp?: boolean) => void>;
  insideKaabaRef: React.MutableRefObject<boolean>;
  kaabaFadeRef: React.MutableRefObject<KaabaFadeState>;
  tourFadeRef: React.MutableRefObject<TourFadeTransitionState>;
  commitTourStopSwapRef: React.MutableRefObject<(idx: number, autoPlay?: boolean) => void>;
  interiorCamStateRef: React.MutableRefObject<InteriorCamState>;
  camAnimRef: React.MutableRefObject<CamAnimState>;
  tourFollowTrackRef: React.MutableRefObject<TourFollowTrackState>;
  walkStateRef: React.MutableRefObject<WalkState>;
}

export interface HaramEngineStateSetters {
  setMode: React.Dispatch<React.SetStateAction<ViewerMode>>;
  setDockExpanded: React.Dispatch<React.SetStateAction<boolean>>;
  setSelectedGate: React.Dispatch<React.SetStateAction<HaramGateInfo | null>>;
  setSelectedLandmark: React.Dispatch<React.SetStateAction<HaramLandmarkInfo | null>>;
  setActiveTourIdx: React.Dispatch<React.SetStateAction<number>>;
  setTourDockVisible: React.Dispatch<React.SetStateAction<boolean>>;
  setTourPlaying: React.Dispatch<React.SetStateAction<boolean>>;
  setTourProgress: React.Dispatch<React.SetStateAction<number>>;
  setTahallulStage: React.Dispatch<React.SetStateAction<0 | 1 | 2>>;
  setLiveLapBadge: React.Dispatch<React.SetStateAction<LiveLapBadge | null>>;
  setTourRitualBanner: React.Dispatch<React.SetStateAction<TourRitualBanner | null>>;
  setShowTahallulCard: React.Dispatch<React.SetStateAction<boolean>>;
  setGateRoutePlaying: React.Dispatch<React.SetStateAction<boolean>>;
  setGateRouteFinished: React.Dispatch<React.SetStateAction<boolean>>;
  setGateRouteProgress: React.Dispatch<React.SetStateAction<number>>;
  setWebglError: React.Dispatch<React.SetStateAction<boolean>>;
  setSceneReady: React.Dispatch<React.SetStateAction<boolean>>;
  setPins: React.Dispatch<React.SetStateAction<ProjectedPin[]>>;
  setInsideKaaba: React.Dispatch<React.SetStateAction<boolean>>;
  setSelectedInteriorHotspot: React.Dispatch<React.SetStateAction<KaabaInteriorHotspot | null>>;
  setMakkahLivePrayerSnap: React.Dispatch<React.SetStateAction<MakkahLivePrayerSnapshot | null>>;
}

export const GATE_DIRECTION_LABELS: ReadonlyArray<{
  id: 'all' | HaramGateDirection;
  ar: string;
  en: string;
}> = [
  { id: 'all', ar: 'الكل', en: 'All' },
  { id: 'south', ar: 'الجنوب', en: 'South' },
  { id: 'west', ar: 'الغرب', en: 'West' },
  { id: 'north', ar: 'الشمال', en: 'North' },
  { id: 'east', ar: 'الشرق والمسعى', en: "East & Mas'a" },
  { id: 'expansion', ar: 'التوسعة الثالثة', en: '3rd Expansion' },
];

export const HERO_CHARACTER_OPTIONS: ReadonlyArray<{
  id: HeroCharacterType;
  ar: string;
  en: string;
}> = [
  { id: 'man', ar: 'رجل', en: 'Man' },
  { id: 'woman', ar: 'امرأة', en: 'Woman' },
];
