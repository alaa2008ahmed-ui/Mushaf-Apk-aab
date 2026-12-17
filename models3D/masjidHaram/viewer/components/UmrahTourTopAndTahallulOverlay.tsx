import React from 'react';
import { Eye, Footprints, Home } from 'lucide-react';
import {
  TourExteriorLandmarkOrigin,
  UMRAH_3D_TOUR_STOPS,
} from '../../masjidHaram3DData';
import type { HeroCharacterType } from '../../masjidHaram3DScene';
import {
  HERO_CHARACTER_OPTIONS,
  LiveLapBadge,
  TourRitualBanner,
  TourViewMode,
} from '../viewerTypes';
import {
  HUD_BADGE_ACCENT,
  HUD_BADGE_SOLID,
  HUD_BOTTOM_STYLE,
  HUD_BOTTOM_WRAPPER,
  HUD_CARD_SHELL,
  HUD_CIRCLE_BTN,
  HUD_SEGMENT_BTN_ACTIVE,
  HUD_SEGMENT_BTN_BASE,
  HUD_SEGMENT_BTN_INACTIVE,
  HUD_SEGMENT_TRACK,
  HUD_SUBPANEL,
  HUD_TOP_STYLE,
  HUD_TOP_WRAPPER,
} from '../../../shared/hud/unifiedHudTheme';

export interface UmrahTourTopAndTahallulOverlayProps {
  isEn: boolean;
  tourOnly: boolean;
  surfaceHudBg: string;
  sceneReady: boolean;
  dockTab: string;
  tourPhase: 'choose-landmark' | 'active';
  tourDockVisible: boolean;
  tourViewMode: TourViewMode;
  heroCharacter: HeroCharacterType;
  activeTourIdx: number;
  selectedTourOrigin: TourExteriorLandmarkOrigin | null;
  tahallulStage: 0 | 1 | 2;
  showTahallulCard: boolean;
  liveLapBadge: LiveLapBadge | null;
  tourRitualBanner: TourRitualBanner | null;
  onClose?: () => void;
  onSetTourViewMode: (next: TourViewMode) => void;
  onSelectHeroCharacter: (next: HeroCharacterType) => void;
  onToggleTourViewAndRefocus: () => void;
  onToggleHeroCharacterInTour: () => void;
}

export const UmrahTourTopAndTahallulOverlay: React.FC<UmrahTourTopAndTahallulOverlayProps> =
  React.memo(
    ({
      isEn,
      tourOnly,
      surfaceHudBg,
      sceneReady,
      dockTab,
      tourPhase,
      tourDockVisible,
      tourViewMode,
      heroCharacter,
      activeTourIdx,
      tahallulStage,
      showTahallulCard,
      liveLapBadge,
      tourRitualBanner,
      onClose,
      onSetTourViewMode,
      onSelectHeroCharacter,
      onToggleTourViewAndRefocus,
      onToggleHeroCharacterInTour,
    }) => {
      const activeStop = UMRAH_3D_TOUR_STOPS[activeTourIdx];

      const dynamicPhase =
        activeTourIdx === 0
          ? isEn
            ? '1. Ihram & Talbiyah Outside Masjid al-Haram'
            : '١. الإحرام والتلبية خارج المسجد الحرام'
          : activeTourIdx === 1
            ? isEn
              ? '2. Entering the Mataf → Black Stone'
              : '٢. دخول صحن الطواف نحو الحجر الأسود'
            : activeStop?.ritualMode === 'marwah-tahallul' && tahallulStage >= 2
              ? heroCharacter === 'woman' || heroCharacter === 'child_f'
                ? isEn
                  ? '9. Modest Trimming & Completion of Umrah'
                  : '٩. التقصير والتحلل للمرأة'
                : isEn
                  ? '9. Tahallul & Completion of Umrah'
                  : '٩. الحلق أو التقصير والتحلل'
              : isEn
                ? activeStop?.phaseEn
                : activeStop?.phaseAr;

      return (
        <>
          {sceneReady &&
            dockTab === 'tour' &&
            tourPhase === 'active' &&
            showTahallulCard && (
              <div className={HUD_BOTTOM_WRAPPER} style={HUD_BOTTOM_STYLE}>
                <div
                  className={`${HUD_CARD_SHELL} px-3.5 py-2.5 space-y-1.5`}
                  style={{ backgroundColor: surfaceHudBg }}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className={`${HUD_BADGE_SOLID} text-[11px]`}>
                      {heroCharacter === 'woman' || heroCharacter === 'child_f'
                        ? isEn
                          ? 'Female Tahallul — Trimming a Fingertip Length'
                          : 'تحلل المرأة — التقصير قدر أنملة'
                        : isEn
                          ? 'Tahallul — Shaving or Trimming'
                          : 'التحلل من العمرة — الحلق أو التقصير'}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-extrabold text-amber-300">
                        {heroCharacter === 'woman' || heroCharacter === 'child_f'
                          ? isEn
                            ? '9. Modest Trimming for Tahallul'
                            : '9. التقصير والتحلل للمرأة'
                          : isEn
                            ? '9. Tahallul (Shaving or Trimming)'
                            : '9. الحلق أو التقصير والتحلل'}
                      </span>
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
                  {heroCharacter === 'woman' || heroCharacter === 'child_f' ? (
                    <>
                      <p className="text-[11px] sm:text-xs text-slate-100 leading-relaxed font-medium">
                        {isEn
                          ? 'After completing the 7th lap of Sa’i at Marwah, a woman remains in a calm, modest private spot away from men’s barber shops to complete her Umrah:'
                          : 'بعد إتمام الشوط السابع عند المروة، تبقى المرأة في مكان هادئ ساتر بعيداً عن محال الحلاقة الرجالية، وتقصّر من أطراف شعرها بنفسها للتحلل وإتمام عمرتها:'}
                      </p>
                      <div
                        className={`${HUD_SUBPANEL} px-3 py-2 text-[11px] sm:text-xs text-slate-100 leading-snug`}
                      >
                        <span className="font-extrabold text-amber-300">
                          {isEn ? 'Female Ruling: ' : 'حكم التحلل للمرأة: '}
                        </span>
                        {isEn
                          ? 'Trim only a fingertip’s length (~1–2 cm) from the ends of her hair. Shaving is forbidden for women, and she does not enter men’s barber shops.'
                          : 'تقصّر قدر أنملة (نحو ١–٢ سم) فقط من أطراف شعرها بنفسها أو بمساعدة محرم/امرأة في مكان مستور، ولا يجوز لها الحلق ولا تدخل محال حلاقة الرجال.'}
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="text-[11px] sm:text-xs text-slate-100 leading-relaxed font-medium">
                        {isEn
                          ? 'After completing the 7th lap of Sa’i at Marwah, the male pilgrim heads to the barber shops in the outer plaza to conclude Umrah with Tahallul:'
                          : 'بعد إتمام الشوط السابع عند المروة، يتجه المعتمر إلى محال الحلاقة في الساحة الخارجية للتحلل من إحرامه وإتمام عمرته:'}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[10.5px] sm:text-[11px] leading-snug">
                        <div
                          className={`${HUD_SUBPANEL} px-2.5 py-1.5 text-slate-100`}
                        >
                          <span className="font-extrabold text-amber-300">
                            {isEn ? 'For Men: ' : 'للرجل: '}
                          </span>
                          {isEn
                            ? 'Shaving the entire head (Al-Halq) is preferable and carries greater reward; trimming all hair evenly also suffices.'
                            : 'الحلق بالموسى لجميع الرأس أفضل وأعظم أجراً، ويجزئ التقصير من جميع الرأس.'}
                        </div>
                        <div
                          className={`${HUD_SUBPANEL} px-2.5 py-1.5 text-slate-100`}
                        >
                          <span className="font-extrabold text-amber-300">
                            {isEn ? 'For Women: ' : 'للمرأة: '}
                          </span>
                          {isEn
                            ? 'Remain away from men’s barber shops and trim only a fingertip’s length (~1–2 cm) from hair ends; shaving is prohibited.'
                            : 'تتحلل في مكان ساتر بعيداً عن محال الحلاقة بتقصير قدر أنملة (١–٢ سم) من أطراف الشعر فقط.'}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

          {sceneReady &&
            dockTab === 'tour' &&
            !(tourOnly && tourPhase === 'active' && !tourDockVisible) && (
              <div className={HUD_TOP_WRAPPER} style={HUD_TOP_STYLE}>
                {!tourOnly && tourPhase === 'choose-landmark' ? (
                  <div
                    className={`${HUD_CARD_SHELL} max-w-2xl px-3.5 py-2.5 space-y-2`}
                    style={{ backgroundColor: surfaceHudBg }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`${HUD_BADGE_SOLID} text-[10.5px]`}>
                        {isEn
                          ? 'Choose Your Exterior Starting Landmark'
                          : 'اختر معلماً خارج الحرم لبدء جولة العمرة'}
                      </span>
                      <span className="text-[10px] font-bold text-amber-200">
                        {isEn ? 'Nearest Gate View' : 'الانطلاق من أقرب باب'}
                      </span>
                    </div>
                    <p className="text-[11px] sm:text-xs text-slate-100 leading-relaxed">
                      {isEn
                        ? 'Choose your preferred view mode below, then tap any famous landmark surrounding Masjid al-Haram to begin the Umrah tour.'
                        : 'اختر أولاً طريقة الرؤية المناسبة لك بالأسفل، ثم اضغط على أي معلم مشهور خارج الحرم من الشاشة أو القائمة لبدء جولة العمرة.'}
                    </p>
                    <div className="pt-1.5 border-t border-white/10 flex items-center justify-between gap-1.5 sm:gap-2 flex-nowrap">
                      <span className="text-[10.5px] sm:text-[11px] font-extrabold text-amber-200 whitespace-nowrap shrink-0">
                        {isEn
                          ? 'Haram View Angle:'
                          : 'زاوية الرؤية في الحرم:'}
                      </span>
                      <div className={HUD_SEGMENT_TRACK}>
                        <button
                          type="button"
                          onClick={() => onSetTourViewMode('closeup')}
                          className={`${HUD_SEGMENT_BTN_BASE} ${
                            tourViewMode === 'closeup'
                              ? HUD_SEGMENT_BTN_ACTIVE
                              : HUD_SEGMENT_BTN_INACTIVE
                          }`}
                        >
                          {isEn ? 'Close-up View' : 'الرؤية من قرب'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onSetTourViewMode('overhead')}
                          className={`${HUD_SEGMENT_BTN_BASE} ${
                            tourViewMode === 'overhead'
                              ? HUD_SEGMENT_BTN_ACTIVE
                              : HUD_SEGMENT_BTN_INACTIVE
                          }`}
                        >
                          {isEn ? 'Overhead View' : 'الرؤية من الأعلى'}
                        </button>
                      </div>
                    </div>
                    <div className="pt-1.5 border-t border-white/10 flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] font-extrabold text-amber-200">
                        {isEn ? 'Pilgrim Character:' : 'شخصية المعتمر:'}
                      </span>
                      <div className={HUD_SEGMENT_TRACK}>
                        {HERO_CHARACTER_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => onSelectHeroCharacter(opt.id)}
                            className={`${HUD_SEGMENT_BTN_BASE} ${
                              heroCharacter === opt.id
                                ? HUD_SEGMENT_BTN_ACTIVE
                                : HUD_SEGMENT_BTN_INACTIVE
                            }`}
                          >
                            {isEn ? opt.en : opt.ar}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="w-full max-w-2xl flex flex-col gap-1.5">
                    <div
                      className={`${HUD_CARD_SHELL} px-3 py-2 flex items-center justify-between gap-2`}
                      style={{ backgroundColor: surfaceHudBg }}
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[11px] font-extrabold text-amber-300 leading-snug">
                            {dynamicPhase}
                          </span>
                          {liveLapBadge && (
                            <span className={`${HUD_BADGE_ACCENT} text-[10px]`}>
                              {liveLapBadge.kind === 'tawaf'
                                ? isEn
                                  ? `Tawaf ${liveLapBadge.lap}/7`
                                  : `الطواف: الشوط ${liveLapBadge.lap}/7`
                                : isEn
                                  ? `Sa'i ${liveLapBadge.lap}/7`
                                  : `السعي: الشوط ${liveLapBadge.lap}/7`}
                            </span>
                          )}
                        </div>

                        {tourRitualBanner &&
                        tourRitualBanner.key !==
                          'marwah-tahallul-completion' ? (
                          <p
                            dir={
                              isEn && tourRitualBanner.textEn ? 'ltr' : 'rtl'
                            }
                            className="text-[11px] font-bold leading-snug line-clamp-2 text-amber-100"
                          >
                            <span className="opacity-85 me-1">
                              {isEn
                                ? tourRitualBanner.badgeEn
                                : tourRitualBanner.badgeAr}
                              :
                            </span>
                            {isEn && tourRitualBanner.textEn
                              ? tourRitualBanner.textEn
                              : tourRitualBanner.textAr}
                            {tourRitualBanner.repeatCount && (
                              <span className="ms-1.5 text-amber-300 font-extrabold">
                                ({tourRitualBanner.repeatCount.current}/
                                {tourRitualBanner.repeatCount.total})
                              </span>
                            )}
                          </p>
                        ) : (
                          !(
                            activeStop?.ritualMode === 'marwah-tahallul' &&
                            tahallulStage >= 1
                          ) &&
                          activeStop?.duaAr && (
                            <p className="text-[11px] font-bold text-slate-200 leading-snug line-clamp-2">
                              {isEn ? activeStop.duaEn : activeStop.duaAr}
                            </p>
                          )
                        )}
                      </div>

                      <span className="px-2.5 py-1 rounded-xl bg-amber-400/20 border border-amber-300/35 text-amber-300 text-[11px] font-extrabold shrink-0">
                        {activeTourIdx + 1} / {UMRAH_3D_TOUR_STOPS.length}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5 pointer-events-auto">
                      <button
                        type="button"
                        onClick={onToggleTourViewAndRefocus}
                        className="px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold whitespace-nowrap text-white border border-white/15 hover:bg-amber-400 hover:text-slate-950 hover:border-amber-300 flex items-center gap-1 cursor-pointer transition-colors"
                        style={{ backgroundColor: surfaceHudBg }}
                        title={
                          isEn ? 'Toggle Camera View' : 'تبديل زاوية الكاميرا'
                        }
                      >
                        {tourViewMode === 'overhead' ? (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>{isEn ? 'Overhead' : 'من الأعلى'}</span>
                          </>
                        ) : (
                          <>
                            <Footprints className="w-3.5 h-3.5" />
                            <span>{isEn ? 'Close-up' : 'من قرب'}</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={onToggleHeroCharacterInTour}
                        className="px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold whitespace-nowrap text-white border border-white/15 hover:bg-amber-400 hover:text-slate-950 hover:border-amber-300 cursor-pointer transition-colors"
                        style={{ backgroundColor: surfaceHudBg }}
                        title={
                          isEn
                            ? 'Switch between Man & Woman without restarting the tour'
                            : 'التبديل بين الرجل والمرأة مع استكمال الجولة'
                        }
                      >
                        {isEn ? 'Change Character' : 'تغيير الشخصية'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
        </>
      );
    }
  );
