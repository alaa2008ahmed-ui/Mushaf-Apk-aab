import React from 'react';
import { DoorOpen, X } from 'lucide-react';
import type { KaabaInteriorHotspot } from '../../masjidHaram3DData';
import {
  HUD_BOTTOM_STYLE,
  HUD_BTN_PRIMARY,
  HUD_CARD_SHELL,
  HUD_CIRCLE_BTN,
  HUD_TOP_STYLE,
} from '../../../shared/hud/unifiedHudTheme';

export interface KaabaInteriorHudProps {
  isEn: boolean;
  surfaceHudBg: string;
  selectedInteriorHotspot: KaabaInteriorHotspot | null;
  onExitKaabaInterior: () => void;
  onCloseHotspot: () => void;
}

export const KaabaInteriorHud: React.FC<KaabaInteriorHudProps> = React.memo(
  ({
    isEn,
    surfaceHudBg,
    selectedInteriorHotspot,
    onExitKaabaInterior,
    onCloseHotspot,
  }) => {
    return (
      <>
        <div
          className="absolute left-3 right-3 z-30 flex items-center justify-between gap-2 pointer-events-none max-w-2xl mx-auto"
          style={HUD_TOP_STYLE}
        >
          <div
            className="pointer-events-auto px-3 py-1.5 rounded-xl border border-white/15 text-amber-300 text-xs font-extrabold shadow-lg"
            style={{ backgroundColor: surfaceHudBg }}
          >
            {isEn ? 'Inside the Holy Kaaba' : 'داخل الكعبة المشرفة'}
          </div>
          <button
            type="button"
            onClick={onExitKaabaInterior}
            className={`pointer-events-auto px-3.5 py-2 rounded-xl text-xs shadow-xl flex items-center gap-1.5 ${HUD_BTN_PRIMARY}`}
          >
            <DoorOpen className="w-4 h-4" />
            <span>{isEn ? 'Exit Kaaba' : 'الخروج من الكعبة'}</span>
          </button>
        </div>

        {selectedInteriorHotspot && (
          <div
            className="absolute left-3 right-3 z-30 flex justify-center pointer-events-none"
            style={{
              top: 'calc(max(12px, var(--app-safe-top, env(safe-area-inset-top, 0px))) + 50px)',
            }}
          >
            <div
              className={`${HUD_CARD_SHELL} max-w-2xl px-3.5 py-2.5 flex items-start justify-between gap-2.5`}
              style={{ backgroundColor: surfaceHudBg }}
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-xs sm:text-sm font-extrabold text-amber-300">
                  {isEn
                    ? selectedInteriorHotspot.titleEn
                    : selectedInteriorHotspot.titleAr}
                </div>
                <div className="text-[10.5px] font-bold text-amber-200">
                  {isEn
                    ? selectedInteriorHotspot.subtitleEn
                    : selectedInteriorHotspot.subtitleAr}
                </div>
                <p className="text-[11px] sm:text-xs text-slate-100 leading-relaxed font-semibold">
                  {isEn
                    ? selectedInteriorHotspot.descriptionEn
                    : selectedInteriorHotspot.descriptionAr}
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseHotspot}
                className={HUD_CIRCLE_BTN}
                aria-label={isEn ? 'Close' : 'إغلاق'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        <div
          className="absolute bottom-2.5 left-1/2 -translate-x-1/2 z-20 pointer-events-none max-w-[94%]"
          style={HUD_BOTTOM_STYLE}
        >
          <div
            className="px-3.5 py-1.5 rounded-xl border border-white/15 text-[10.5px] font-bold text-slate-200 text-center whitespace-nowrap shadow-lg"
            style={{ backgroundColor: surfaceHudBg }}
          >
            {isEn
              ? 'Drag to look 360° · Pinch to zoom in/out · Tap landmarks'
              : 'اسحب للالتفات 360° · إصبعان لتقريب الرؤية · اضغط على المعالم'}
          </div>
        </div>
      </>
    );
  }
);
