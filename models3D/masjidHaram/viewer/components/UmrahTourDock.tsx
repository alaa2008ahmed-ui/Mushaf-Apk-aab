import React from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Gauge,
  Home,
  Moon,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Sun,
  Sunset,
} from 'lucide-react';
import {
  TourExteriorLandmarkOrigin,
  UMRAH_3D_TOUR_STOPS,
} from '../../masjidHaram3DData';
import type { HeroCharacterType, LightingPreset } from '../../masjidHaram3DScene';
import type { GraphicsQualityPreset } from '../../../shared/performance/threePerformanceOptimizer';
import type { LiveLapBadge } from '../viewerTypes';
import {
  getQualityPresetLabel,
  QUALITY_PRESET_ORDER,
} from '../tourAndMathHelpers';
import {
  HUD_BADGE_ACCENT,
  HUD_BOTTOM_STYLE,
  HUD_BOTTOM_WRAPPER,
  HUD_BTN_ACTIVE,
  HUD_BTN_PRIMARY,
  HUD_BTN_SECONDARY,
  HUD_CARD_SHELL,
  HUD_CIRCLE_BTN,
  HUD_SUBPANEL,
} from '../../../shared/hud/unifiedHudTheme';

export interface UmrahTourDockProps {
  isEn: boolean;
  isRTL: boolean;
  surfaceHudBg: string;
  dockExpanded: boolean;
  activeTourIdx: number;
  tourProgress: number;
  tourPlaying: boolean;
  tourSpeed: 1 | 2 | 4;
  tahallulStage: 0 | 1 | 2;
  heroCharacter: HeroCharacterType;
  selectedTourOrigin: TourExteriorLandmarkOrigin | null;
  liveLapBadge: LiveLapBadge | null;
  lighting: LightingPreset;
  qualityPreset: GraphicsQualityPreset;
  qualityMenuOpen: boolean;
  qualityMenuRef: React.RefObject<HTMLDivElement | null>;
  progressBarFillRef: React.RefObject<HTMLDivElement | null>;
  onClose?: () => void;
  onSafeClose: (fromPointerUp?: boolean) => void;
  onToggleDockExpanded: () => void;
  onTourStop: (idx: number, autoPlay?: boolean) => void;
  onTogglePlayPause: (umrahCompleted: boolean) => void;
  onSkipStage: () => void;
  onCycleSpeed: () => void;
  onToggleQualityMenu: () => void;
  onSelectQualityPreset: (preset: GraphicsQualityPreset) => void;
  onCycleLighting: () => void;
  onRefocusCamera: () => void;
}

export const UmrahTourDock: React.FC<UmrahTourDockProps> = React.memo(
  ({
    isEn,
    isRTL,
    surfaceHudBg,
    dockExpanded,
    activeTourIdx,
    tourProgress,
    tourPlaying,
    tourSpeed,
    tahallulStage,
    heroCharacter,
    liveLapBadge,
    lighting,
    qualityPreset,
    qualityMenuOpen,
    qualityMenuRef,
    progressBarFillRef,
    onClose,
    onSafeClose,
    onToggleDockExpanded,
    onTourStop,
    onTogglePlayPause,
    onSkipStage,
    onCycleSpeed,
    onToggleQualityMenu,
    onSelectQualityPreset,
    onCycleLighting,
    onRefocusCamera,
  }) => {
    const currentStop =
      UMRAH_3D_TOUR_STOPS[activeTourIdx] || UMRAH_3D_TOUR_STOPS[0];
    const currentTitle =
      activeTourIdx === 0
        ? isEn
          ? 'Stage 1: Ihram & Talbiyah Outside the Haram'
          : 'المرحلة 1: الإحرام والتلبية خارج المسجد الحرام'
        : activeTourIdx === 1
          ? isEn
            ? 'Stage 2: Entering the Mataf to Black Stone'
            : 'المرحلة 2: دخول صحن الطواف إلى الحجر الأسود'
          : currentStop.ritualMode === 'marwah-tahallul' && tahallulStage >= 2
            ? heroCharacter === 'woman' || heroCharacter === 'child_f'
              ? isEn
                ? '9. Modest Trimming for Tahallul'
                : '9. التقصير والتحلل للمرأة'
              : isEn
                ? '9. Tahallul (Shaving or Trimming)'
                : '9. الحلق أو التقصير والتحلل'
            : isEn
              ? currentStop.titleEn
              : currentStop.titleAr;
    const currentInstruction =
      activeTourIdx === 0
        ? isEn
          ? 'Standing directly outside Masjid al-Haram, reciting Talbiyah before entering the Mataf courtyard.'
          : 'الوقوف خارج المسجد الحرام مع عقد نية العمرة وترديد التلبية استعداداً لدخول صحن الطواف.'
        : activeTourIdx === 1
          ? isEn
            ? 'Walking inside the Mataf courtyard directly toward the Black Stone alignment point to start Tawaf.'
            : 'المشي داخل صحن الطواف وصولاً إلى نقطة بداية الطواف المحاذية للحجر الأسود.'
          : isEn
            ? currentStop.detailEn
            : currentStop.detailAr;
    const overallProgress =
      ((activeTourIdx + tourProgress) / UMRAH_3D_TOUR_STOPS.length) * 100;
    const umrahCompleted =
      activeTourIdx >= UMRAH_3D_TOUR_STOPS.length - 1 &&
      tourProgress >= 0.99 &&
      !tourPlaying;

    return (
      <div className={HUD_BOTTOM_WRAPPER} style={HUD_BOTTOM_STYLE}>
        <div
          ref={qualityMenuRef}
          className="w-full relative pointer-events-auto"
          onClick={(e) => {
            e.stopPropagation();
            if (!umrahCompleted || !onClose) return;
            const target = e.target as HTMLElement | null;
            if (
              target?.closest(
                'button, a, input, select, [role="button"], [role="menu"], [role="menuitemradio"]'
              )
            ) {
              return;
            }
            e.preventDefault();
            onSafeClose(false);
          }}
        >
          <div
            className={HUD_CARD_SHELL}
            style={{ backgroundColor: surfaceHudBg }}
          >
            <div className="h-1.5 w-full bg-white/10 rounded-t-2xl overflow-hidden">
              <div
                ref={progressBarFillRef}
                className="h-full bg-amber-400 transition-[width] duration-150 ease-linear"
                style={{
                  width: `${Math.min(100, Math.max(1, overallProgress))}%`,
                }}
              />
            </div>

            <div className="px-3.5 py-2 flex items-center justify-between gap-2 border-b border-white/10">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-extrabold text-amber-300 leading-snug truncate">
                  {currentTitle}
                </span>
                {liveLapBadge && (
                  <span className={`${HUD_BADGE_ACCENT} text-[11px]`}>
                    {liveLapBadge.kind === 'tawaf'
                      ? isEn
                        ? `Circuit ${liveLapBadge.lap}/7`
                        : `الشوط ${liveLapBadge.lap}/7`
                      : isEn
                        ? `Lap ${liveLapBadge.lap}/7`
                        : `الشوط ${liveLapBadge.lap}/7`}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={onToggleDockExpanded}
                className={`p-1.5 rounded-xl ${HUD_BTN_SECONDARY}`}
                aria-label={
                  dockExpanded
                    ? isEn
                      ? 'Collapse Panel'
                      : 'تصغير البطاقة'
                    : isEn
                      ? 'Expand Panel'
                      : 'توسيع البطاقة'
                }
              >
                {dockExpanded ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronUp className="w-4 h-4" />
                )}
              </button>
            </div>

            {dockExpanded && (
              <div className="p-3 space-y-2.5">
                {umrahCompleted && (
                  <div
                    className={`${HUD_SUBPANEL} px-3 py-2 flex items-center justify-between gap-2`}
                  >
                    <span className="text-xs font-extrabold text-amber-200">
                      {isEn
                        ? 'Umrah Tour Completed — May Allah accept your Umrah!'
                        : 'اكتملت جولة العمرة — عمرةٌ مقبولة وسعياً مشكوراً!'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onTourStop(0, true)}
                      className={`px-3 py-1 rounded-lg text-[11px] shrink-0 ${HUD_BTN_PRIMARY}`}
                    >
                      {isEn ? 'Replay' : 'إعادة الجولة'}
                    </button>
                  </div>
                )}

                <p className="text-xs leading-relaxed text-slate-200 font-medium">
                  {currentInstruction}
                </p>

                <div className="flex flex-nowrap items-center justify-between gap-[3px] sm:gap-1.5 pt-0.5">
                  <div className="flex flex-nowrap items-center gap-1 sm:gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={activeTourIdx === 0}
                      onClick={() =>
                        onTourStop(Math.max(0, activeTourIdx - 1), false)
                      }
                      className={`${
                        isRTL ? 'order-3' : 'order-1'
                      } p-1.5 rounded-xl disabled:opacity-35 shrink-0 ${HUD_BTN_SECONDARY}`}
                      title={isEn ? 'Previous Stage' : 'السابق'}
                      aria-label={isEn ? 'Previous Stage' : 'السابق'}
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onTogglePlayPause(umrahCompleted)}
                      className={`order-2 p-1.5 rounded-xl shrink-0 ${HUD_BTN_PRIMARY}`}
                      title={
                        tourPlaying
                          ? isEn
                            ? 'Pause'
                            : 'إيقاف'
                          : isEn
                            ? 'Play'
                            : 'تشغيل'
                      }
                      aria-label={
                        tourPlaying
                          ? isEn
                            ? 'Pause'
                            : 'إيقاف'
                          : isEn
                            ? 'Play'
                            : 'تشغيل'
                      }
                    >
                      {tourPlaying ? (
                        <Pause className="w-4 h-4" />
                      ) : (
                        <Play className="w-4 h-4" />
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={activeTourIdx >= UMRAH_3D_TOUR_STOPS.length - 1}
                      onClick={() =>
                        onTourStop(
                          Math.min(
                            UMRAH_3D_TOUR_STOPS.length - 1,
                            activeTourIdx + 1
                          ),
                          false
                        )
                      }
                      className={`${
                        isRTL ? 'order-1' : 'order-3'
                      } p-1.5 rounded-xl disabled:opacity-35 shrink-0 ${HUD_BTN_SECONDARY}`}
                      title={isEn ? 'Next Stage' : 'التالي'}
                      aria-label={isEn ? 'Next Stage' : 'التالي'}
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex flex-nowrap items-center gap-1 sm:gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={activeTourIdx >= UMRAH_3D_TOUR_STOPS.length - 1}
                      onClick={onSkipStage}
                      className={`p-1.5 rounded-xl disabled:opacity-35 shrink-0 ${HUD_BTN_SECONDARY}`}
                      title={isEn ? 'Skip Stage' : 'تخطي المرحلة'}
                      aria-label={isEn ? 'Skip Stage' : 'تخطي المرحلة'}
                    >
                      <SkipForward className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={onCycleSpeed}
                      className={`px-2 sm:px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold shrink-0 ${HUD_BTN_SECONDARY}`}
                      title={
                        isEn
                          ? 'Speed: 1x -> 2x -> 4x'
                          : 'السرعة: 1x -> 2x -> 4x'
                      }
                    >
                      {tourSpeed}x
                    </button>

                    <div className="relative shrink-0">
                      {dockExpanded && qualityMenuOpen && (
                        <div
                          role="menu"
                          aria-label={
                            isEn ? 'Performance Mode' : 'وضع الأداء'
                          }
                          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 z-30 min-w-[105px] rounded-xl backdrop-blur-md border border-white/20 p-1 shadow-2xl space-y-0.5"
                          style={{ backgroundColor: surfaceHudBg }}
                        >
                          {QUALITY_PRESET_ORDER.map((preset) => {
                            const active = qualityPreset === preset;
                            return (
                              <button
                                key={preset}
                                type="button"
                                role="menuitemradio"
                                aria-checked={active}
                                onClick={() => onSelectQualityPreset(preset)}
                                className={`w-full flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg text-[10px] whitespace-nowrap cursor-pointer border transition-colors ${
                                  active
                                    ? HUD_BTN_ACTIVE
                                    : 'text-white/90 hover:bg-white/10 border-transparent font-bold'
                                }`}
                              >
                                <span>
                                  {getQualityPresetLabel(preset, isEn)}
                                </span>
                                {active && (
                                  <Check className="w-3 h-3 shrink-0" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={onToggleQualityMenu}
                        aria-expanded={qualityMenuOpen}
                        aria-haspopup="menu"
                        className={`p-1.5 rounded-xl border shrink-0 cursor-pointer transition-colors ${
                          qualityMenuOpen
                            ? HUD_BTN_ACTIVE
                            : HUD_BTN_SECONDARY
                        }`}
                        title={`${
                          isEn ? 'Performance' : 'وضع الأداء'
                        }: ${getQualityPresetLabel(qualityPreset, isEn)}`}
                        aria-label={`${
                          isEn ? 'Performance' : 'وضع الأداء'
                        }: ${getQualityPresetLabel(qualityPreset, isEn)}`}
                      >
                        <Gauge className="w-4 h-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={onCycleLighting}
                      className={`p-1.5 rounded-xl shrink-0 ${HUD_BTN_SECONDARY}`}
                      title={
                        isEn ? 'Toggle Time of Day' : 'تبديل الإضاءة'
                      }
                    >
                      {lighting === 'day' ? (
                        <Sun className="w-4 h-4" />
                      ) : lighting === 'sunset' ? (
                        <Sunset className="w-4 h-4" />
                      ) : (
                        <Moon className="w-4 h-4" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={onRefocusCamera}
                      className={`p-1.5 rounded-xl shrink-0 ${HUD_BTN_SECONDARY}`}
                      title={
                        isEn ? 'Refocus Camera' : 'إعادة متابعة الكاميرا'
                      }
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>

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
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }
);
