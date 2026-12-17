import React, { useId } from 'react';
import type { MadinahThemePalette } from '../MadinahFrameSVG';
import type { MadinahFrameDesignId } from './madinahFrameTypes';
import {
    MadinahVerticalPatternContent,
    MadinahHorizontalPatternContent,
    MadinahCornerRosetteSVG,
    MadinahBottomBadgeSVG,
} from './madinahOuterFrameParts';
import {
    MadinahSurahBannerPatternContent,
    MadinahSurahBannerCartoucheSVG,
} from './madinahSurahBannerParts';
import {
    MadinahHeaderCircleSVG,
    MadinahHeaderBadgeSVG,
    MadinahHeaderSurahFrameSVG,
} from './madinahHeaderBarParts';

/* ============================================================================
   4. LIVE MINIATURE FRAME PREVIEW FOR MADINAH SETTINGS MODAL
   ============================================================================ */

export const MadinahFrameMiniPreview: React.FC<{
    design: MadinahFrameDesignId;
    palette: MadinahThemePalette;
}> = ({ design, palette }) => {
    const uid = useId().replace(/:/g, '');
    const hPatId = `mf-prev-h-${uid}`;
    const vPatId = `mf-prev-v-${uid}`;
    const bPatId = `mf-prev-b-${uid}`;
    const isDark =
        palette.frameBg.toLowerCase() === '#121316' ||
        palette.bannerText.toLowerCase() === '#f8fafc';
    const whiteSurface = isDark ? palette.frameBg : '#ffffff';
    const whiteStage = isDark ? palette.cartoucheFill : '#ffffff';
    const previewPalette = isDark
        ? palette
        : { ...palette, frameBg: '#ffffff', cartoucheFill: '#ffffff' };

    return (
        <div
            className="w-full h-[86px] rounded-xl overflow-hidden relative flex flex-col border"
            style={{
                backgroundColor: whiteSurface,
                borderColor: previewPalette.primary,
            }}
        >
            {/* Top Bar Mini Preview */}
            <div
                className="h-[24px] px-2 flex items-center justify-between gap-1.5 border-b shrink-0"
                style={{
                    backgroundColor: whiteSurface,
                    borderBottomColor: previewPalette.primary,
                }}
            >
                <div className="relative w-[16px] h-[16px] shrink-0">
                    <MadinahHeaderCircleSVG design={design} palette={previewPalette} />
                </div>
                <div className="relative flex-1 h-[15px] min-w-0">
                    <MadinahHeaderSurahFrameSVG design={design} palette={previewPalette} />
                </div>
                <div className="relative w-[20px] h-[15px] shrink-0">
                    <MadinahHeaderBadgeSVG design={design} palette={previewPalette} />
                </div>
                <div className="relative w-[16px] h-[16px] shrink-0">
                    <MadinahHeaderCircleSVG design={design} palette={previewPalette} />
                </div>
            </div>

            {/* Outer Frame & Inner Surah Cartouche Mini Preview */}
            <div className="flex-1 min-h-0 relative flex items-stretch px-[10px] pb-[10px]">
                {/* Left Side Frame */}
                <svg className="absolute left-0 top-0 bottom-[10px] w-[10px] h-[calc(100%-10px)]" preserveAspectRatio="none">
                    <defs>
                        <pattern id={vPatId} width="16" height="36" patternUnits="userSpaceOnUse" patternTransform="scale(0.625)">
                            <MadinahVerticalPatternContent design={design} palette={previewPalette} />
                        </pattern>
                    </defs>
                    <rect width="100%" height="100%" fill={`url(#${vPatId})`} />
                </svg>

                {/* Right Side Frame */}
                <svg className="absolute right-0 top-0 bottom-[10px] w-[10px] h-[calc(100%-10px)]" preserveAspectRatio="none" style={{ transform: 'scaleX(-1)' }}>
                    <rect width="100%" height="100%" fill={`url(#${vPatId})`} />
                </svg>

                {/* Bottom Frame */}
                <svg className="absolute left-[10px] right-[10px] bottom-0 h-[10px] w-[calc(100%-20px)]" preserveAspectRatio="none">
                    <defs>
                        <pattern id={hPatId} width="36" height="16" patternUnits="userSpaceOnUse" patternTransform="scale(0.625)">
                            <MadinahHorizontalPatternContent design={design} palette={previewPalette} />
                        </pattern>
                    </defs>
                    <rect width="100%" height="100%" fill={`url(#${hPatId})`} />
                </svg>

                {/* Corners */}
                <div className="absolute left-0 bottom-0 w-[12px] h-[12px]">
                    <MadinahCornerRosetteSVG design={design} palette={previewPalette} />
                </div>
                <div className="absolute right-0 bottom-0 w-[12px] h-[12px]">
                    <MadinahCornerRosetteSVG design={design} palette={previewPalette} />
                </div>

                {/* Inner Stage + Miniature Surah Banner */}
                <div
                    className="flex-1 min-w-0 flex flex-col items-center justify-center px-2 py-1.5 border-x border-b"
                    style={{
                        backgroundColor: whiteStage,
                        borderColor: previewPalette.gold,
                    }}
                >
                    <div
                        className="w-full h-[26px] rounded-[5px] relative flex items-center justify-center border overflow-hidden"
                        style={{
                            backgroundColor: whiteSurface,
                            borderColor: previewPalette.primary,
                        }}
                    >
                        <svg className="absolute inset-0 w-full h-full pointer-events-none">
                            <defs>
                                <pattern id={bPatId} width="32" height="16" patternUnits="userSpaceOnUse">
                                    <MadinahSurahBannerPatternContent design={design} palette={previewPalette} />
                                </pattern>
                            </defs>
                            <rect width="100%" height="100%" fill={`url(#${bPatId})`} />
                        </svg>
                        <div className="relative w-[60%] h-[19px] flex items-center justify-center">
                            <MadinahSurahBannerCartoucheSVG design={design} palette={previewPalette} />
                            <span
                                className="relative z-10 text-[9.5px] font-bold leading-none truncate px-1"
                                style={{ color: previewPalette.bannerText }}
                            >
                                الفاتحة
                            </span>
                        </div>
                    </div>
                </div>

                {/* Bottom Center Page Medallion */}
                <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[34px] h-[12px]">
                    <MadinahBottomBadgeSVG design={design} palette={previewPalette} />
                </div>
            </div>
        </div>
    );
};
