import React from 'react';
import { Footprints, Navigation, X } from 'lucide-react';
import type { HaramGateInfo, HaramLandmarkInfo } from '../../masjidHaram3DData';
import type { WalkState } from '../viewerTypes';
import {
  HUD_BTN_PRIMARY,
  HUD_CARD_SHELL,
  HUD_CIRCLE_BTN,
  HUD_SUBPANEL,
  HUD_TOP_STYLE,
  HUD_TOP_WRAPPER,
} from '../../../shared/hud/unifiedHudTheme';

export interface SelectedLandmarkBannerProps {
  isEn: boolean;
  surfaceHudBg: string;
  selectedGate: HaramGateInfo | null;
  selectedLandmark: HaramLandmarkInfo | null;
  onEnterFromSelectedGate: () => void;
  onEnterSafaMarwahWalk: () => void;
  onCloseBanner: () => void;
}

export const SelectedLandmarkBanner: React.FC<SelectedLandmarkBannerProps> =
  React.memo(
    ({
      isEn,
      surfaceHudBg,
      selectedGate,
      selectedLandmark,
      onEnterFromSelectedGate,
      onEnterSafaMarwahWalk,
      onCloseBanner,
    }) => {
      if (
        !selectedGate &&
        (!selectedLandmark || selectedLandmark.id === 'exterior-overview')
      ) {
        return null;
      }

      return (
        <div className={HUD_TOP_WRAPPER} style={HUD_TOP_STYLE}>
          <div
            className={`${HUD_CARD_SHELL} max-w-2xl max-h-[42vh] overflow-y-auto px-3.5 py-2.5 flex items-start justify-between gap-2.5`}
            style={{ backgroundColor: surfaceHudBg }}
          >
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs sm:text-sm font-extrabold text-amber-300">
                  {selectedGate
                    ? isEn
                      ? `${selectedGate.nameEn} · Gate ${selectedGate.number}`
                      : `${selectedGate.nameAr} · باب رقم ${selectedGate.number}`
                    : isEn
                      ? selectedLandmark!.nameEn
                      : selectedLandmark!.nameAr}
                </span>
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
                ((isEn
                  ? selectedLandmark.infoSectionsEn
                  : selectedLandmark.infoSectionsAr
                )?.length ?? 0) > 0 && (
                  <div className={`space-y-1 ${HUD_SUBPANEL} px-2.5 py-2`}>
                    {(isEn
                      ? selectedLandmark.infoSectionsEn!
                      : selectedLandmark.infoSectionsAr!
                    ).map((item) => (
                      <div
                        key={item.label}
                        className="text-[11px] sm:text-xs leading-snug text-slate-100"
                      >
                        <span className="font-extrabold text-amber-200 me-1">
                          {item.label}
                        </span>
                        <span>{item.text}</span>
                      </div>
                    ))}
                  </div>
                )}
              {selectedLandmark?.ritualNoteAr && (
                <p className="text-[11px] font-bold text-amber-200 leading-snug">
                  {isEn
                    ? selectedLandmark.ritualNoteEn
                    : selectedLandmark.ritualNoteAr}
                </p>
              )}
              {selectedGate && (
                <div className="pt-1 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onEnterFromSelectedGate}
                    className={`px-3 py-1.5 rounded-xl text-[11px] flex items-center gap-1.5 ${HUD_BTN_PRIMARY}`}
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>
                      {isEn
                        ? 'Enter through this gate'
                        : selectedGate.leadsTo === 'masa'
                          ? 'ادخل من الباب إلى المسعى'
                          : 'ادخل من الباب إلى الكعبة'}
                    </span>
                  </button>
                </div>
              )}
              {!selectedGate &&
                selectedLandmark &&
                (selectedLandmark.id === 'safa-marwah' ||
                  selectedLandmark.id === 'safa-mount' ||
                  selectedLandmark.id === 'marwah-mount') && (
                  <div className="pt-1 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onEnterSafaMarwahWalk}
                      className={`px-3 py-1.5 rounded-xl text-[11px] flex items-center gap-1.5 ${HUD_BTN_PRIMARY}`}
                    >
                      <Footprints className="w-3.5 h-3.5" />
                      <span>
                        {isEn
                          ? "Walk Inside Al-Mas'a (Safa & Marwah)"
                          : 'تجول مشياً داخل الصفا والمروة'}
                      </span>
                    </button>
                  </div>
                )}
            </div>
            <button
              type="button"
              onClick={onCloseBanner}
              className={HUD_CIRCLE_BTN}
              title={isEn ? 'Close' : 'إغلاق'}
              aria-label={isEn ? 'Close info' : 'إغلاق'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      );
    }
  );

export interface WalkJoystickOverlayProps {
  isEn: boolean;
  isRTL: boolean;
  dockExpanded: boolean;
  joystickKnob: { x: number; y: number };
  joystickBaseRef: React.RefObject<HTMLDivElement | null>;
  walkStateRef: React.MutableRefObject<WalkState>;
  updateJoystickFromEvent: (clientX: number, clientY: number) => void;
  resetJoystick: () => void;
}

export const WalkJoystickOverlay: React.FC<WalkJoystickOverlayProps> = React.memo(
  ({
    isEn,
    isRTL,
    dockExpanded,
    joystickKnob,
    joystickBaseRef,
    walkStateRef,
    updateJoystickFromEvent,
    resetJoystick,
  }) => {
    return (
      <div
        className={`absolute z-20 flex flex-col items-center gap-1.5 ${
          isRTL ? 'right-4' : 'left-4'
        }`}
        style={{
          bottom: dockExpanded ? '210px' : '24px',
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
          {isEn
            ? 'Move · Drag screen to look'
            : 'تحرك بالدائرة · اسحب الشاشة للنظر'}
        </span>
      </div>
    );
  }
);
