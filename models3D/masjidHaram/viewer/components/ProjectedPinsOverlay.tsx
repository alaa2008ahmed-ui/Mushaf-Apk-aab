import React from 'react';
import {
  HARAM_GATES,
  HARAM_LANDMARKS,
  HaramGateInfo,
  HaramLandmarkInfo,
  KAABA_INTERIOR_HOTSPOTS,
  KaabaInteriorHotspot,
  TOUR_EXTERIOR_ORIGINS,
  TourExteriorLandmarkOrigin,
} from '../../masjidHaram3DData';
import type { DockTab, ProjectedPin, TourRitualBanner } from '../viewerTypes';
import { HUD_BTN_PRIMARY } from '../../../shared/hud/unifiedHudTheme';

export interface ProjectedPinsOverlayProps {
  isEn: boolean;
  tourOnly: boolean;
  surfaceHudBg: string;
  sceneReady: boolean;
  webglError: boolean;
  insideKaaba: boolean;
  showLabels: boolean;
  dockTab: DockTab;
  tourPhase: 'choose-landmark' | 'active';
  activeTourIdx: number;
  selectedTourOrigin: TourExteriorLandmarkOrigin | null;
  selectedGate: HaramGateInfo | null;
  selectedLandmark: HaramLandmarkInfo | null;
  selectedInteriorHotspot: KaabaInteriorHotspot | null;
  pins: ProjectedPin[];
  tourRitualBanner: TourRitualBanner | null;
  pinElsRef: React.MutableRefObject<Record<string, HTMLButtonElement | null>>;
  takbirBadgeRef: React.RefObject<HTMLDivElement | null>;
  heroBannerRef: React.RefObject<HTMLDivElement | null>;
  onClose?: () => void;
  onSelectInteriorHotspot: (hotspot: KaabaInteriorHotspot | null) => void;
  onSelectTourExteriorLandmark: (origin: TourExteriorLandmarkOrigin) => void;
  onSelectGate: (gate: HaramGateInfo, enterInside?: boolean) => void;
  onSelectLandmark: (landmark: HaramLandmarkInfo) => void;
}

export const ProjectedPinsOverlay: React.FC<ProjectedPinsOverlayProps> = React.memo(
  ({
    isEn,
    tourOnly,
    surfaceHudBg,
    sceneReady,
    webglError,
    insideKaaba,
    showLabels,
    dockTab,
    tourPhase,
    activeTourIdx,
    selectedTourOrigin,
    selectedGate,
    selectedLandmark,
    selectedInteriorHotspot,
    pins,
    tourRitualBanner,
    pinElsRef,
    takbirBadgeRef,
    heroBannerRef,
    onClose,
    onSelectInteriorHotspot,
    onSelectTourExteriorLandmark,
    onSelectGate,
    onSelectLandmark,
  }) => {
    return (
      <>
        {!sceneReady && !webglError && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#0f172a] text-white px-6 text-center">
            <p className="text-sm font-extrabold">
              {tourOnly
                ? isEn
                  ? 'Preparing Umrah Tour…'
                  : 'جارٍ تجهيز جولة العمرة…'
                : isEn
                  ? 'Preparing Masjid al-Haram…'
                  : 'جارٍ تجهيز مجسم المسجد الحرام…'}
            </p>
          </div>
        )}

        {webglError && (
          <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#0f172a] text-white px-6 text-center gap-3">
            <p className="text-base font-extrabold text-amber-300">
              {isEn
                ? '3D Graphics Context Unavailable'
                : 'تعذر تشغيل محرك الرسوميات ثلاثي الأبعاد'}
            </p>
            <p className="text-xs text-slate-300 max-w-sm leading-relaxed">
              {isEn
                ? 'Please ensure hardware acceleration / WebGL is supported on this device.'
                : 'يرجى التأكد من دعم WebGL على هذا الجهاز وإعادة المحاولة.'}
            </p>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className={`px-4 py-2 rounded-xl text-xs ${HUD_BTN_PRIMARY}`}
              >
                {isEn ? 'Back' : 'رجوع'}
              </button>
            )}
          </div>
        )}

        {sceneReady && (
          <>
            {(insideKaaba ||
              showLabels ||
              dockTab === 'tour' ||
              (dockTab === 'gates' && selectedGate)) &&
              pins.map((pin) => {
                const isActive = insideKaaba
                  ? selectedInteriorHotspot?.id === pin.id
                  : dockTab === 'tour'
                    ? tourPhase === 'active' &&
                      ((pin.kind === 'gate' &&
                        selectedTourOrigin?.nearestGateId === pin.id) ||
                        (pin.kind === 'landmark' &&
                          (selectedLandmark?.id === pin.id ||
                            (activeTourIdx === 0 &&
                              selectedTourOrigin?.landmarkId === pin.id))))
                    : (pin.kind === 'gate' && selectedGate?.id === pin.id) ||
                      (pin.kind === 'landmark' && selectedLandmark?.id === pin.id);
                return (
                  <button
                    key={pin.id}
                    ref={(el) => {
                      if (el) pinElsRef.current[pin.id] = el;
                      else delete pinElsRef.current[pin.id];
                    }}
                    type="button"
                    onClick={() => {
                      if (insideKaaba) {
                        const hs =
                          KAABA_INTERIOR_HOTSPOTS.find(
                            (item) => item.id === pin.id
                          ) || null;
                        onSelectInteriorHotspot(hs);
                        return;
                      }
                      if (dockTab === 'tour') {
                        if (tourPhase === 'choose-landmark') {
                          const origin = TOUR_EXTERIOR_ORIGINS.find(
                            (o) => o.landmarkId === pin.id
                          );
                          if (origin) onSelectTourExteriorLandmark(origin);
                        }
                        return;
                      }
                      if (pin.kind === 'gate') {
                        const g = HARAM_GATES.find((item) => item.id === pin.id);
                        if (g) onSelectGate(g, false);
                      } else {
                        const lm = HARAM_LANDMARKS.find(
                          (item) => item.id === pin.id
                        );
                        if (lm) onSelectLandmark(lm);
                      }
                    }}
                    style={{
                      transform: `translate3d(${pin.x}px, ${pin.y}px, 0) translate(-50%, -100%)`,
                      backgroundColor: isActive ? '#fbbf24' : surfaceHudBg,
                      color: isActive ? '#0f172a' : '#ffffff',
                      borderColor: isActive
                        ? '#fde68a'
                        : 'rgba(255,255,255,0.22)',
                    }}
                    className="absolute top-0 left-0 z-10 px-2.5 py-1 rounded-xl border text-[10.5px] font-extrabold whitespace-nowrap shadow-lg cursor-pointer transition-colors"
                  >
                    {pin.label}
                  </button>
                );
              })}

            <div
              ref={takbirBadgeRef}
              style={{
                display: 'none',
                backgroundColor: surfaceHudBg,
                transform:
                  'translate3d(0px, 0px, 0) translate(-50%, -100%)',
              }}
              className="absolute top-0 left-0 z-20 pointer-events-none px-3 py-1 rounded-xl border-2 border-amber-300/85 text-amber-200 font-extrabold text-sm sm:text-base shadow-xl whitespace-nowrap"
            >
              الله أكبر
            </div>

            <div
              ref={heroBannerRef}
              style={{
                visibility: 'hidden',
                backgroundColor: surfaceHudBg,
                transform:
                  'translate3d(0px, 0px, 0) translate(-50%, -100%)',
              }}
              className="absolute top-0 left-0 z-20 pointer-events-none w-max max-w-[min(86vw,345px)] px-3.5 py-2 rounded-2xl border-2 text-center shadow-2xl border-amber-300/85 text-amber-100"
            >
              {dockTab === 'tour' &&
                tourPhase === 'active' &&
                tourRitualBanner && (
                  <div className="space-y-1">
                    <div className="text-[10px] font-extrabold text-amber-300">
                      {isEn
                        ? tourRitualBanner.badgeEn
                        : tourRitualBanner.badgeAr}
                    </div>
                    <p
                      dir={isEn && tourRitualBanner.textEn ? 'ltr' : 'rtl'}
                      className="text-xs sm:text-sm font-extrabold leading-relaxed"
                    >
                      {isEn && tourRitualBanner.textEn
                        ? tourRitualBanner.textEn
                        : tourRitualBanner.textAr}
                      {tourRitualBanner.repeatCount && (
                        <span className="ms-1.5 text-[11px] text-amber-300">
                          ({tourRitualBanner.repeatCount.current}/
                          {tourRitualBanner.repeatCount.total})
                        </span>
                      )}
                    </p>
                  </div>
                )}
            </div>
          </>
        )}
      </>
    );
  }
);
