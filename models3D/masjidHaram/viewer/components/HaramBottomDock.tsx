import React from 'react';
import { Home } from 'lucide-react';
import {
  HARAM_GATES,
  HARAM_LANDMARKS,
  HaramGateDirection,
  HaramGateInfo,
  HaramLandmarkInfo,
  TOUR_EXTERIOR_ORIGINS,
  TourExteriorLandmarkOrigin,
} from '../../masjidHaram3DData';
import type {
  LightingPreset,
  MakkahLivePrayerSnapshot,
} from '../../masjidHaram3DScene';
import type { GraphicsQualityPreset } from '../../../shared/performance/threePerformanceOptimizer';
import {
  DockTab,
  GATE_DIRECTION_LABELS,
  ViewerMode,
} from '../viewerTypes';
import {
  EXTERIOR_TOUR_LANDMARK_SET,
  getQualityPresetLabel,
  QUALITY_PRESET_ORDER,
} from '../tourAndMathHelpers';
import {
  HUD_BADGE_ACCENT,
  HUD_BOTTOM_STYLE,
  HUD_BOTTOM_WRAPPER,
  HUD_BTN_ACTIVE,
  HUD_BTN_INACTIVE,
  HUD_BTN_PRIMARY,
  HUD_CARD_SHELL,
  HUD_CIRCLE_BTN,
  HUD_SWITCH_TRACK_BASE,
  HUD_SWITCH_TRACK_OFF,
  HUD_SWITCH_TRACK_ON,
  HUD_TAB_BTN_ACTIVE,
  HUD_TAB_BTN_BASE,
  HUD_TAB_BTN_INACTIVE,
  HUD_TAB_TRACK,
} from '../../../shared/hud/unifiedHudTheme';

export interface HaramBottomDockProps {
  isEn: boolean;
  tourOnly: boolean;
  surfaceHudBg: string;
  mode: ViewerMode;
  dockTab: DockTab;
  tourPhase: 'choose-landmark' | 'active';
  lighting: LightingPreset;
  showLabels: boolean;
  showSurroundingLandmarks: boolean;
  qualityPreset: GraphicsQualityPreset;
  gateFilter: 'all' | HaramGateDirection;
  filteredGates: HaramGateInfo[];
  selectedGate: HaramGateInfo | null;
  selectedLandmark: HaramLandmarkInfo | null;
  gateRouteOrigin: TourExteriorLandmarkOrigin | null;
  gateRoutePlaying: boolean;
  gateRouteFinished: boolean;
  gateRouteProgress: number;
  onClose?: () => void;
  onSwitchToLandmarksTab: () => void;
  onSwitchToGatesTab: () => void;
  onSwitchToSettingsTab: () => void;
  onToggleMode: () => void;
  onCycleLighting: () => void;
  onToggleLabels: () => void;
  onResetView: () => void;
  onToggleSurroundingLandmarks: () => void;
  onSelectQualityPreset: (preset: GraphicsQualityPreset) => void;
  onSelectLandmark: (landmark: HaramLandmarkInfo) => void;
  onEnterKaabaInterior: () => void;
  onSetGateFilter: (filter: 'all' | HaramGateDirection) => void;
  onSelectGate: (gate: HaramGateInfo, enterInside?: boolean) => void;
  onToggleGateRoutePlayPause: () => void;
  onStartGateRouteFromLandmark: (
    gate: HaramGateInfo,
    origin: TourExteriorLandmarkOrigin
  ) => void;
  onSelectTourExteriorLandmark: (origin: TourExteriorLandmarkOrigin) => void;
  makkahLivePrayerSnap?: MakkahLivePrayerSnapshot | null;
  onToggleMakkahLiveAuto?: () => void;
}

export const HaramBottomDock: React.FC<HaramBottomDockProps> = React.memo(
  ({
    isEn,
    tourOnly,
    surfaceHudBg,
    mode,
    dockTab,
    tourPhase,
    lighting,
    showLabels,
    showSurroundingLandmarks,
    qualityPreset,
    gateFilter,
    filteredGates,
    selectedGate,
    selectedLandmark,
    gateRouteOrigin,
    gateRoutePlaying,
    gateRouteFinished,
    gateRouteProgress,
    onClose,
    onSwitchToLandmarksTab,
    onSwitchToGatesTab,
    onSwitchToSettingsTab,
    onToggleMode,
    onCycleLighting,
    onToggleLabels,
    onResetView,
    onToggleSurroundingLandmarks,
    onSelectQualityPreset,
    onSelectLandmark,
    onEnterKaabaInterior,
    onSetGateFilter,
    onSelectGate,
    onToggleGateRoutePlayPause,
    onStartGateRouteFromLandmark,
    onSelectTourExteriorLandmark,
    makkahLivePrayerSnap,
    onToggleMakkahLiveAuto,
  }) => {
    const isLiveCongregationTime = Boolean(
      !tourOnly &&
        makkahLivePrayerSnap?.active &&
        (makkahLivePrayerSnap?.autoLiveEnabled || makkahLivePrayerSnap?.isPreview)
    );

    return (
      <div className={HUD_BOTTOM_WRAPPER} style={HUD_BOTTOM_STYLE}>
        <div
          className={`${HUD_CARD_SHELL} p-2.5 space-y-2`}
          style={{ backgroundColor: surfaceHudBg }}
        >
          {!tourOnly && (
            <div className={HUD_TAB_TRACK}>
              <div className="grid grid-cols-3 gap-1 flex-1 min-w-0">
                <button
                  type="button"
                  onClick={onSwitchToLandmarksTab}
                  className={`${HUD_TAB_BTN_BASE} ${
                    dockTab === 'landmarks'
                      ? HUD_TAB_BTN_ACTIVE
                      : HUD_TAB_BTN_INACTIVE
                  }`}
                >
                  {isEn ? 'Landmarks' : 'المعالم'}
                </button>

                <button
                  type="button"
                  onClick={onSwitchToGatesTab}
                  className={`${HUD_TAB_BTN_BASE} ${
                    dockTab === 'gates'
                      ? HUD_TAB_BTN_ACTIVE
                      : HUD_TAB_BTN_INACTIVE
                  }`}
                >
                  {isEn ? 'Gates' : 'الأبواب'}
                </button>

                <button
                  type="button"
                  onClick={onSwitchToSettingsTab}
                  className={`${HUD_TAB_BTN_BASE} ${
                    dockTab === 'settings'
                      ? HUD_TAB_BTN_ACTIVE
                      : HUD_TAB_BTN_INACTIVE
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
                  title={
                    isEn
                      ? 'Return to Hajj & Umrah'
                      : 'العودة إلى صفحة الحج والعمرة'
                  }
                  aria-label={
                    isEn
                      ? 'Return to Hajj & Umrah'
                      : 'العودة إلى صفحة الحج والعمرة'
                  }
                >
                  <Home className="w-4 h-4" />
                </button>
              )}
            </div>
          )}

          {dockTab === 'settings' && (
            <div className="space-y-2 py-0.5">
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={onToggleMode}
                  className={`py-2 px-2 rounded-xl text-[11px] text-center cursor-pointer transition-colors border ${
                    mode === 'walk' ? HUD_BTN_ACTIVE : HUD_BTN_INACTIVE
                  }`}
                >
                  {mode === 'walk'
                    ? isEn
                      ? 'Walking Mode'
                      : 'وضع المشي'
                    : isEn
                      ? 'Walk Mode'
                      : 'تجول مشياً'}
                </button>

                <button
                  type="button"
                  onClick={onCycleLighting}
                  className={`py-2 px-2 rounded-xl text-[11px] text-center cursor-pointer transition-colors border ${HUD_BTN_INACTIVE}`}
                >
                  {lighting === 'day'
                    ? isEn
                      ? 'Day Light'
                      : 'إضاءة نهارية'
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
                  onClick={onToggleLabels}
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
                  onClick={onResetView}
                  className={`col-span-3 py-2 px-2 rounded-xl text-[11px] text-center cursor-pointer transition-colors border ${HUD_BTN_INACTIVE}`}
                >
                  {isEn ? 'Reset View' : 'إعادة ضبط العرض'}
                </button>
              </div>

              {!tourOnly && (
                <div className="pt-1.5 border-t border-white/10 flex items-center justify-between gap-3">
                  <span className="text-[11px] font-extrabold text-amber-200">
                    {isEn
                      ? 'Show Surrounding Landmarks'
                      : 'إظهار المعالم المحيطة'}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    dir="ltr"
                    aria-checked={showSurroundingLandmarks}
                    aria-label={
                      isEn
                        ? 'Show Surrounding Landmarks'
                        : 'إظهار المعالم المحيطة'
                    }
                    onClick={onToggleSurroundingLandmarks}
                    className={`${HUD_SWITCH_TRACK_BASE} ${
                      showSurroundingLandmarks
                        ? HUD_SWITCH_TRACK_ON
                        : HUD_SWITCH_TRACK_OFF
                    }`}
                  >
                    <span
                      className={`inline-block h-4.5 w-4.5 rounded-full bg-white shadow transition-transform ${
                        showSurroundingLandmarks
                          ? 'translate-x-5'
                          : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>
              )}

              {!tourOnly &&
                makkahLivePrayerSnap &&
                onToggleMakkahLiveAuto && (
                  <div className="pt-1.5 border-t border-white/10">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[11px] font-extrabold text-amber-200">
                        {isEn
                          ? 'Grand Congregation (Makkah Live)'
                          : 'صلاة الجماعة الكبرى (بث مكة المباشر)'}
                      </span>
                      <button
                        type="button"
                        role="switch"
                        dir="ltr"
                        aria-checked={makkahLivePrayerSnap.autoLiveEnabled}
                        aria-label={
                          isEn
                            ? 'Grand Congregation Makkah Live'
                            : 'صلاة الجماعة الكبرى بث مكة المباشر'
                        }
                        onClick={onToggleMakkahLiveAuto}
                        className={`${HUD_SWITCH_TRACK_BASE} ${
                          makkahLivePrayerSnap.autoLiveEnabled
                            ? HUD_SWITCH_TRACK_ON
                            : HUD_SWITCH_TRACK_OFF
                        }`}
                      >
                        <span
                          className={`inline-block h-4.5 w-4.5 rounded-full bg-white shadow transition-transform ${
                            makkahLivePrayerSnap.autoLiveEnabled
                              ? 'translate-x-5'
                              : 'translate-x-0.5'
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                )}

              <div className="pt-1 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold text-slate-200">
                  {isEn ? '3D Performance' : 'أداء المجسم والحرارة'}
                </span>
                <div className="flex items-center gap-1">
                  {QUALITY_PRESET_ORDER.map((preset) => {
                    const active = qualityPreset === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => onSelectQualityPreset(preset)}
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

          {dockTab === 'landmarks' && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
                {HARAM_LANDMARKS.filter(
                  (lm) => !EXTERIOR_TOUR_LANDMARK_SET.has(lm.id)
                ).map((lm) => {
                  const isSel = selectedLandmark?.id === lm.id;
                  return (
                    <React.Fragment key={lm.id}>
                      <button
                        type="button"
                        onClick={() => onSelectLandmark(lm)}
                        className={`px-3 py-1.5 rounded-xl text-[11.5px] whitespace-nowrap shrink-0 cursor-pointer transition-colors border ${
                          isSel ? HUD_BTN_ACTIVE : HUD_BTN_INACTIVE
                        }`}
                      >
                        {isEn ? lm.nameEn : lm.nameAr}
                      </button>
                      {!tourOnly && lm.id === 'kaaba' && (
                        <button
                          type="button"
                          onClick={onEnterKaabaInterior}
                          className={`px-3 py-1.5 rounded-xl text-[11.5px] whitespace-nowrap shrink-0 cursor-pointer transition-colors border ${HUD_BTN_INACTIVE}`}
                        >
                          {isEn
                            ? 'Inside the Kaaba'
                            : 'داخل الكعبة المشرفة'}
                        </button>
                      )}
                    </React.Fragment>
                  );
                })}
                {!tourOnly && showSurroundingLandmarks && (
                  <>
                    <span
                      aria-hidden="true"
                      className="mx-1 h-5 w-px shrink-0 bg-white/20"
                    />
                    {HARAM_LANDMARKS.filter((lm) =>
                      EXTERIOR_TOUR_LANDMARK_SET.has(lm.id)
                    ).map((lm) => {
                      const isSel = selectedLandmark?.id === lm.id;
                      return (
                        <button
                          key={lm.id}
                          type="button"
                          onClick={() => onSelectLandmark(lm)}
                          className={`px-3 py-1.5 rounded-xl text-[11.5px] whitespace-nowrap shrink-0 cursor-pointer transition-colors border ${
                            isSel ? HUD_BTN_ACTIVE : HUD_BTN_INACTIVE
                          }`}
                        >
                          {isEn ? lm.nameEn : lm.nameAr}
                        </button>
                      );
                    })}
                  </>
                )}
              </div>
              <p className="text-[10.5px] text-slate-300 text-center">
                {mode === 'orbit'
                  ? isEn
                    ? '1 finger: Rotate 360° · 2 fingers: Pinch zoom & pan · Tap any gate'
                    : 'إصبع واحد: تدوير 360° · إصبعان: تقريب وتبعيد وتحريك · اضغط على أي باب للدخول'
                  : isEn
                    ? 'Joystick: Walk inside/outside · Drag screen: Look around'
                    : 'الدائرة: مشي داخل وخارج الحرم · اسحب الشاشة للالتفات حولك'}
              </p>
            </div>
          )}

          {dockTab === 'gates' && (
            <div className="space-y-2">
              <div className="flex items-center gap-1 overflow-x-auto hide-scrollbar">
                {GATE_DIRECTION_LABELS.map((d) => {
                  const active = gateFilter === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onSetGateFilter(d.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                        active ? HUD_BTN_ACTIVE : HUD_BTN_INACTIVE
                      }`}
                    >
                      {isEn ? d.en : d.ar}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
                {filteredGates.length === 0 ? (
                  <span className="text-xs text-slate-300 px-2 py-1">
                    {isEn
                      ? 'No gates match your search'
                      : 'لا توجد أبواب مطابقة للبحث'}
                  </span>
                ) : (
                  filteredGates.map((gate) => {
                    const isSel = selectedGate?.id === gate.id;
                    return (
                      <button
                        key={gate.id}
                        type="button"
                        onClick={() => onSelectGate(gate, false)}
                        className={`px-3 py-1.5 rounded-xl text-[11px] whitespace-nowrap shrink-0 cursor-pointer border flex items-center gap-1.5 transition-colors ${
                          isSel ? HUD_BTN_ACTIVE : HUD_BTN_INACTIVE
                        }`}
                      >
                        <span className="font-mono text-[10px] opacity-85">
                          #{gate.number}
                        </span>
                        <span>{isEn ? gate.nameEn : gate.nameAr}</span>
                      </button>
                    );
                  })
                )}
              </div>

              {selectedGate && (
                <div className="pt-1.5 border-t border-white/10 space-y-1">
                  {isLiveCongregationTime ? (
                    <p className="text-[10.5px] font-bold text-amber-200/90 text-center py-0.5">
                      {isEn
                        ? 'Reaching gates via surrounding landmarks is paused during congregational prayer.'
                        : 'تم إيقاف ميزة الوصول إلى الأبواب عن طريق المعالم مؤقتاً أثناء صلاة الجماعة.'}
                    </p>
                  ) : (
                    <>
                      <div className="flex items-center justify-between gap-2 text-[10.5px]">
                        <span className="font-extrabold text-amber-200">
                          {isEn
                            ? `Walk to ${selectedGate.nameEn} from a surrounding landmark:`
                            : `اختر معلماً محيطاً للانطلاق منه إلى ${selectedGate.nameAr}:`}
                        </span>
                        {gateRouteOrigin && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={onToggleGateRoutePlayPause}
                              className={`px-2 py-0.5 rounded-md text-[10px] ${HUD_BTN_PRIMARY}`}
                            >
                              {gateRouteFinished
                                ? isEn
                                  ? 'Replay'
                                  : 'إعادة'
                                : gateRoutePlaying
                                  ? isEn
                                    ? 'Pause'
                                    : 'إيقاف'
                                  : isEn
                                    ? 'Resume'
                                    : 'متابعة'}
                            </button>
                            <span className={`${HUD_BADGE_ACCENT} text-[10px]`}>
                              {gateRouteFinished
                                ? isEn
                                  ? 'Arrived'
                                  : 'تم الوصول للباب'
                                : `${Math.round(gateRouteProgress * 100)}%`}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5">
                        {TOUR_EXTERIOR_ORIGINS.map((origin) => {
                          const isSelOrigin =
                            gateRouteOrigin?.landmarkId === origin.landmarkId;
                          return (
                            <button
                              key={origin.landmarkId}
                              type="button"
                              onClick={() =>
                                onStartGateRouteFromLandmark(selectedGate, origin)
                              }
                              className={`px-2.5 py-1.5 rounded-xl text-[11px] whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                                isSelOrigin ? HUD_BTN_ACTIVE : HUD_BTN_INACTIVE
                              }`}
                            >
                              {isEn ? origin.nameEn : origin.nameAr}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {!tourOnly && dockTab === 'tour' && tourPhase === 'choose-landmark' && (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5 flex-1 min-w-0">
                {TOUR_EXTERIOR_ORIGINS.map((origin) => {
                  const gate = HARAM_GATES.find(
                    (g) => g.id === origin.nearestGateId
                  );
                  return (
                    <button
                      key={origin.landmarkId}
                      type="button"
                      onClick={() => onSelectTourExteriorLandmark(origin)}
                      className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-amber-400 hover:text-slate-950 border border-white/10 hover:border-amber-300 text-start transition-colors shrink-0 cursor-pointer group"
                    >
                      <div className="text-[11.5px] font-extrabold whitespace-nowrap">
                        {isEn ? origin.nameEn : origin.nameAr}
                      </div>
                      {gate && (
                        <div className="text-[10px] text-amber-300 group-hover:text-slate-900 font-bold whitespace-nowrap">
                          {isEn
                            ? `Nearest: ${gate.nameEn} (${gate.number})`
                            : `أقرب باب: ${gate.nameAr} (${gate.number})`}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
              {tourOnly && onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className={HUD_CIRCLE_BTN}
                  title={
                    isEn
                      ? 'Return to Hajj & Umrah'
                      : 'العودة إلى صفحة الحج والعمرة'
                  }
                  aria-label={
                    isEn
                      ? 'Return to Hajj & Umrah'
                      : 'العودة إلى صفحة الحج والعمرة'
                  }
                >
                  <Home className="w-4 h-4" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }
);
