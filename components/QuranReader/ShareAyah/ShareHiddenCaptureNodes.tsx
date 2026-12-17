import React from 'react';
import { toArabic } from '../constants';
import { renderTajweedTextHtml } from '../MushafPage';
import { QuranPageDesignPalette, isQuranPageShareDesignId } from '../../../utils/share/shareCardDesignsQuran';
import {
    FrameOverlay,
    IslamicFlourish,
    QuranPageBottomDivider,
    QuranPageSurahBanner,
    ShareBgOption,
    ShareDesignAssets,
    ShareFrameOption,
    SharePageChunk,
    computeShareArtboardLayout,
    getChunkTypography,
} from './shareStudioConstants';

interface ShareHiddenCaptureNodesProps {
    pageChunks: SharePageChunk[];
    userRatio: number;
    selectedBg: ShareBgOption;
    selectedFrame: ShareFrameOption;
    selectedFont: string;
    textColor: string;
    bismillahColor?: string | null;
    customText: string;
    showBismillah: boolean;
    isMushafLikeMode: boolean;
    shareType: 'text' | 'image' | 'page' | 'audio';
    isEn: boolean;
    quranPagePalette: QuranPageDesignPalette | null;
    quranSurahBannerUrl: string;
    shareDesignAssets: ShareDesignAssets | null;
    hiddenImageCaptureRef: React.RefObject<HTMLDivElement | null>;
    hiddenCapturePagesRef: React.MutableRefObject<(HTMLDivElement | null)[]>;
    getAyahText: (s: number, a: number, strip?: boolean) => string;
    getSurahName: (s: number) => string;
    getExplanationText: (s: number, a: number) => string;
}

interface HiddenCaptureChunkProps {
    chunk: SharePageChunk;
    chunkIdx: number;
    containerRef: React.Ref<HTMLDivElement>;
    userRatio: number;
    selectedBg: ShareBgOption;
    selectedFrame: ShareFrameOption;
    selectedFont: string;
    textColor: string;
    bismillahColor?: string | null;
    customText: string;
    showBismillah: boolean;
    isMushafLikeMode: boolean;
    shareType: 'text' | 'image' | 'page' | 'audio';
    isEn: boolean;
    quranPagePalette: QuranPageDesignPalette | null;
    quranSurahBannerUrl: string;
    shareDesignAssets: ShareDesignAssets | null;
    getAyahText: (s: number, a: number, strip?: boolean) => string;
    getSurahName: (s: number) => string;
    getExplanationText: (s: number, a: number) => string;
}

const HiddenCaptureChunk: React.FC<HiddenCaptureChunkProps> = ({
    chunk,
    chunkIdx,
    containerRef,
    userRatio,
    selectedBg,
    selectedFrame,
    selectedFont,
    textColor,
    bismillahColor,
    customText,
    showBismillah,
    isMushafLikeMode,
    shareType,
    isEn,
    quranPagePalette,
    quranSurahBannerUrl,
    shareDesignAssets,
    getAyahText,
    getSurahName,
    getExplanationText,
}) => {
    const outerBoxRef = React.useRef<HTMLDivElement>(null);
    const middleBoxRef = React.useRef<HTMLDivElement>(null);
    const [autoFitScale, setAutoFitScale] = React.useState(1);
    const [hideDecorations, setHideDecorations] = React.useState(false);

    const ayahSignature = `${chunk.pageNumber}:${chunk.ayahs.map((a) => `${a.s}-${a.a}`).join(',')}`;

    React.useLayoutEffect(() => {
        setAutoFitScale(1);
        setHideDecorations(false);
    }, [ayahSignature, userRatio, selectedFont, selectedBg.id, selectedFrame.id, showBismillah, customText, shareType, isMushafLikeMode]);

    React.useLayoutEffect(() => {
        let cancelled = false;

        const checkAndFit = () => {
            if (cancelled) return;
            const middle = middleBoxRef.current;
            const outer = outerBoxRef.current;
            if (!middle || !outer) return;

            const middleOverflowY = middle.scrollHeight > middle.clientHeight + 2;
            const outerOverflowY = outer.scrollHeight > outer.clientHeight + 2;
            const middleOverflowX = middle.scrollWidth > middle.clientWidth + 2;

            if (!middleOverflowY && !outerOverflowY && !middleOverflowX) return;

            const canHideDecorations =
                !hideDecorations &&
                !(selectedBg.designId && isQuranPageShareDesignId(selectedBg.designId)) &&
                !selectedBg.isPhoto &&
                chunk.totalChars < 280;

            if (canHideDecorations) {
                setHideDecorations(true);
                return;
            }

            if (autoFitScale <= 0.28) return;

            const targetH = middleOverflowY
                ? middle.clientHeight
                : Math.max(1, outer.clientHeight - (outer.scrollHeight - middle.clientHeight));
            const actualH = middle.scrollHeight;
            const targetW = middle.clientWidth;
            const actualW = middle.scrollWidth;

            const ratioH = middleOverflowY || outerOverflowY
                ? Math.sqrt(Math.max(0.1, targetH) / Math.max(1, actualH))
                : 1;
            const ratioW = middleOverflowX
                ? Math.max(0.1, targetW) / Math.max(1, actualW)
                : 1;

            const step = Math.min(0.92, ratioH, ratioW);
            const nextScale = Math.max(0.28, Math.round(autoFitScale * step * 1000) / 1000);
            if (nextScale < autoFitScale) {
                setAutoFitScale(nextScale);
            }
        };

        checkAndFit();

        let active = true;
        if (typeof document !== 'undefined' && document.fonts?.ready) {
            document.fonts.ready.then(() => {
                if (active && !cancelled) {
                    requestAnimationFrame(() => {
                        if (active && !cancelled) checkAndFit();
                    });
                }
            });
        }

        return () => {
            active = false;
            cancelled = true;
        };
    }, [ayahSignature, userRatio, selectedFont, selectedBg.id, selectedFrame.id, showBismillah, customText, shareType, autoFitScale, hideDecorations]);

    const frameInsets = selectedBg.frameInsets;
    const artboardLayout = computeShareArtboardLayout(selectedBg, selectedFrame, 1080, 1920);
    const frameSpaceScale = artboardLayout.frameSpaceScale;
    const photoFooterScale = artboardLayout.footerScale;

    const chunkTypo = getChunkTypography(chunk.totalChars, userRatio * frameSpaceScale);
    const captureAyahSize = Math.max(16, Math.round(chunkTypo.ayahFontSize * autoFitScale));
    const captureBismillahSize = Math.max(18, Math.round(chunkTypo.bismillahSize * frameSpaceScale * autoFitScale));
    const captureExplanationSize = Math.max(16, Math.round(chunkTypo.explanationFontSize * autoFitScale));
    const effectiveLineHeight = autoFitScale < 0.78
        ? Math.max(1.38, Math.round(chunkTypo.lineHeight * (0.85 + 0.15 * autoFitScale) * 100) / 100)
        : chunkTypo.lineHeight;

    const isLightSurface = selectedBg.id === 'bg_white' || Boolean(selectedBg.isLight);
    const primaryTextShadow = isLightSurface
        ? (selectedBg.isPhoto ? '0 2px 8px rgba(255,255,255,0.65)' : 'none')
        : selectedBg.isPhoto
        ? '0 4px 18px rgba(0,0,0,0.68), 0 1px 4px rgba(0,0,0,0.55)'
        : '0 6px 14px rgba(0,0,0,0.55)';
    const secondaryTextShadow = isLightSurface
        ? (selectedBg.isPhoto ? '0 2px 6px rgba(255,255,255,0.55)' : 'none')
        : '0 4px 10px rgba(0,0,0,0.5)';

    const isShort = chunk.totalChars < 280;
    const chunkExplanation = chunk.ayahs.map((ay) => getExplanationText(ay.s, ay.a)).filter((t) => t).join('\n');
    const firstChunkAyah = chunk.ayahs[0];
    const hasMultipleSurahsInChunk = chunk.ayahs.some((ay, idx) => idx > 0 && ay.s !== firstChunkAyah?.s);
    const showTopBismillah =
        showBismillah &&
        !(firstChunkAyah?.s === 9 && firstChunkAyah?.a === 1) &&
        !(firstChunkAyah?.s === 1 && firstChunkAyah?.a === 1);
    const showTopSurahLabel =
        shareType === 'page' &&
        hasMultipleSurahsInChunk &&
        firstChunkAyah?.a === 1;

    return (
        <div
            id={chunkIdx === 0 ? 'hidden-image-capture' : `hidden-image-capture-${chunkIdx}`}
            ref={containerRef}
            style={{
                position: 'relative',
                width: '1080px',
                height: '1920px',
                minHeight: '1920px',
                maxHeight: '1920px',
                boxSizing: 'border-box',
                borderRadius: selectedBg.type === 'share_design' ? '0px' : '36px',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: artboardLayout.paddingCss,
                textAlign: 'center',
                backgroundColor: selectedBg.type === 'solid' ? selectedBg.value : undefined,
                backgroundImage: selectedBg.type !== 'solid' ? selectedBg.value : undefined,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                border: selectedBg.type === 'share_design' ? 'none' : `12px solid ${selectedBg.border}`,
                direction: isEn ? 'ltr' : 'rtl',
            }}
        >
            {selectedBg.type === 'share_design' && shareDesignAssets?.exportBackdropUrl ? (
                <>
                    <img
                        src={shareDesignAssets.exportBackdropUrl}
                        alt=""
                        style={{
                            position: 'absolute',
                            inset: 0,
                            width: '100%',
                            height: '100%',
                            objectFit: selectedBg.isPhoto ? 'cover' : 'fill',
                            pointerEvents: 'none',
                            zIndex: 0,
                        }}
                    />
                    {selectedBg.isPhoto && shareDesignAssets.photoScrim && (
                        <div
                            style={{
                                position: 'absolute',
                                inset: 0,
                                backgroundImage: shareDesignAssets.photoScrim,
                                pointerEvents: 'none',
                                zIndex: 1,
                            }}
                        />
                    )}
                </>
            ) : (
                selectedBg.id !== 'bg_white' &&
                !selectedBg.isLight && (
                    <div
                        style={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            backgroundColor: selectedBg.overlay || 'rgba(0, 0, 0, 0.22)',
                        }}
                    />
                )
            )}
            <FrameOverlay frame={selectedFrame} scale={4} />
            <div
                ref={outerBoxRef}
                style={{
                    position: 'relative',
                    zIndex: 10,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    width: '100%',
                    height: '100%',
                    minHeight: 0,
                    overflow: 'hidden',
                    flex: 1,
                    boxSizing: 'border-box',
                }}
            >
                {/* Top Bismillah / Quran Surah Banner Header */}
                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: '8px', flexShrink: 0 }}>
                    {quranPagePalette && firstChunkAyah && (
                        <QuranPageSurahBanner
                            surahNum={firstChunkAyah.s}
                            scale={1}
                            isEn={isEn}
                            quranPagePalette={quranPagePalette}
                            quranSurahBannerUrl={quranSurahBannerUrl}
                        />
                    )}
                    {!quranPagePalette && showTopSurahLabel && (
                        <p
                            style={{
                                fontFamily: 'var(--font-amiri-quran), var(--font-hafs), serif',
                                fontSize: `${Math.round(captureBismillahSize * 0.92)}px`,
                                color: selectedBg.accent,
                                margin: '0 0 4px 0',
                                textShadow: secondaryTextShadow,
                                fontWeight: 'bold',
                            }}
                        >
                            سُورَةُ {getSurahName(firstChunkAyah.s)}
                        </p>
                    )}
                    {!quranPagePalette && !selectedBg.isPhoto && isShort && !hideDecorations &&
                        (selectedBg.type === 'share_design' && shareDesignAssets?.upperMotifUrl ? (
                            <img
                                src={shareDesignAssets.upperMotifUrl}
                                alt=""
                                style={{
                                    width: '580px',
                                    height: '128px',
                                    objectFit: 'contain',
                                    pointerEvents: 'none',
                                    margin: '8px 0',
                                }}
                            />
                        ) : (
                            <IslamicFlourish color={selectedBg.accent} scale={2} />
                        ))}
                </div>

                {/* Middle Verse & Explanation auto-centered & adaptively sized to stay inside all borders */}
                <div
                    ref={middleBoxRef}
                    style={{
                        flex: 1,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                        alignItems: 'center',
                        width: '100%',
                        padding: selectedFrame.id !== 'none' ? '12px 28px' : '12px 0',
                        minHeight: 0,
                        overflow: 'hidden',
                        boxSizing: 'border-box',
                    }}
                >
                    {showTopBismillah && (
                        <p
                            style={{
                                fontFamily: 'var(--font-amiri-quran), var(--font-hafs), serif',
                                fontSize: `${captureBismillahSize}px`,
                                color: bismillahColor || textColor,
                                margin: `0 0 ${Math.max(6, Math.round(18 * autoFitScale))}px 0`,
                                textShadow: primaryTextShadow,
                                fontWeight: 'bold',
                                textAlign: 'center',
                            }}
                        >
                            بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                        </p>
                    )}
                    <p
                        className="share-preview-text"
                        style={{
                            lineHeight: effectiveLineHeight,
                            fontFamily: selectedFont,
                            fontSize: `${captureAyahSize}px`,
                            color: textColor,
                            textShadow: primaryTextShadow,
                            margin: 0,
                            fontWeight: 'bold',
                            whiteSpace: 'normal',
                            letterSpacing: 0,
                            wordBreak: 'keep-all',
                            fontFeatureSettings: '"kern", "liga", "clig", "calt", "ccmp"',
                            textRendering: 'optimizeLegibility',
                            textAlign: 'center',
                            width: '100%',
                            padding: selectedFrame.id !== 'none' ? '0 20px' : '0',
                            boxSizing: 'border-box',
                        }}
                    >
                        {chunk.ayahs.map((ay, idx) => {
                            const isNewMidChunkSurah = idx > 0 && ay.a === 1;
                            return (
                                <React.Fragment key={`${ay.s}-${ay.a}-${idx}`}>
                                    {isNewMidChunkSurah && (
                                        <>
                                            {quranPagePalette ? (
                                                <span style={{ display: 'block', marginTop: '14px' }}>
                                                    <QuranPageSurahBanner
                                                        surahNum={ay.s}
                                                        scale={1}
                                                        isEn={isEn}
                                                        quranPagePalette={quranPagePalette}
                                                        quranSurahBannerUrl={quranSurahBannerUrl}
                                                    />
                                                </span>
                                            ) : (
                                                <span
                                                    style={{
                                                        display: 'block',
                                                        fontFamily: 'var(--font-amiri-quran), var(--font-hafs), serif',
                                                        fontSize: `${Math.round(captureBismillahSize * 0.9)}px`,
                                                        color: selectedBg.accent,
                                                        marginTop: '14px',
                                                        marginBottom: '2px',
                                                        lineHeight: 1.4,
                                                        fontWeight: 'bold',
                                                        textShadow: secondaryTextShadow,
                                                    }}
                                                >
                                                    سُورَةُ {getSurahName(ay.s)}
                                                </span>
                                            )}
                                            {showBismillah && ay.s !== 9 && (
                                                <span
                                                    style={{
                                                        display: 'block',
                                                        fontFamily: 'var(--font-amiri-quran), var(--font-hafs), serif',
                                                        fontSize: `${Math.round(captureBismillahSize * 0.88)}px`,
                                                        color: bismillahColor || textColor,
                                                        marginBottom: '8px',
                                                        lineHeight: 1.4,
                                                        fontWeight: 'bold',
                                                        textShadow: secondaryTextShadow,
                                                    }}
                                                >
                                                    بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                                                </span>
                                            )}
                                        </>
                                    )}
                                    <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: renderTajweedTextHtml(getAyahText(ay.s, ay.a, false)) }} />
                                    {(() => {
                                        const numStr = toArabic(ay.a);
                                        const bracketSize = '0.92em';
                                        const numSize = numStr.length >= 3 ? '0.76em' : numStr.length === 2 ? '0.84em' : '0.92em';
                                        const bracketColor = quranPagePalette ? quranPagePalette.verseBracket : textColor;
                                        const numberColor = quranPagePalette ? quranPagePalette.verseNumber : textColor;
                                        const markerFont = "'Amiri Quran', 'Amiri', serif";
                                        return (
                                            <>
                                                <span style={{ fontFamily: markerFont, fontSize: bracketSize, fontWeight: 'bold', color: bracketColor }}> ﴿</span>
                                                <span style={{ fontFamily: markerFont, fontSize: numSize, fontWeight: 'bold', color: numberColor }}>{numStr}</span>
                                                <span style={{ fontFamily: markerFont, fontSize: bracketSize, fontWeight: 'bold', color: bracketColor }}>﴾ </span>
                                            </>
                                        );
                                    })()}
                                </React.Fragment>
                            );
                        })}
                    </p>
                    {chunkExplanation && (
                        <p
                            style={{
                                fontFamily: 'var(--font-cairo), sans-serif',
                                fontSize: `${captureExplanationSize}px`,
                                color: textColor,
                                opacity: 0.92,
                                marginTop: `${Math.max(10, Math.round(28 * autoFitScale))}px`,
                                textAlign: 'center',
                                lineHeight: autoFitScale < 0.78 ? '1.45' : '1.65',
                                textShadow: secondaryTextShadow,
                                maxWidth: '94%',
                            }}
                        >
                            {chunkExplanation}
                        </p>
                    )}
                    {!quranPagePalette && !selectedBg.isPhoto && isShort && !hideDecorations &&
                        (selectedBg.type === 'share_design' && shareDesignAssets?.lowerMotifUrl ? (
                            <img
                                src={shareDesignAssets.lowerMotifUrl}
                                alt=""
                                style={{
                                    width: '580px',
                                    height: '128px',
                                    objectFit: 'contain',
                                    pointerEvents: 'none',
                                    margin: '10px 0',
                                }}
                            />
                        ) : (
                            <IslamicFlourish color={selectedBg.accent} scale={2} />
                        ))}
                </div>

                {/* Bottom Metadata & Footer */}
                <div
                    style={{
                        width: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        flexShrink: 0,
                        paddingBottom: customText ? (selectedFrame.id !== 'none' ? '20px' : '16px') : selectedFrame.id !== 'none' ? '12px' : '8px',
                        gap: customText ? '10px' : '14px',
                        boxSizing: 'border-box',
                    }}
                >
                    {quranPagePalette && (
                        <QuranPageBottomDivider
                            mushafPageNum={chunk.mushafPage}
                            scale={1}
                            quranPagePalette={quranPagePalette}
                        />
                    )}
                    <p
                        style={{
                            fontFamily: selectedFont.includes('hafs-uthmani') || selectedFont.includes('me-quran') ? 'var(--font-amiri), var(--font-cairo), serif' : selectedFont,
                            color: textColor,
                            textShadow: secondaryTextShadow,
                            fontSize: `${Math.round(38 * photoFooterScale)}px`,
                            fontWeight: 'bold',
                            opacity: 0.96,
                            textAlign: 'center',
                            margin: 0,
                            lineHeight: 1.35,
                        }}
                    >
                        {chunk.surahInfoText}
                    </p>
                    {!quranPagePalette && (
                        <div
                            style={{
                                width: frameInsets || selectedBg.vectorInsets ? '54%' : '60%',
                                borderTop: `2px solid ${selectedBg.dividerColor || (selectedBg.isLight ? 'rgba(0, 0, 0, 0.2)' : 'rgba(255, 255, 255, 0.35)')}`,
                            }}
                        />
                    )}
                    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                        <a
                            href="https://play.google.com/store/apps/details?id=com.AhmedLaila.Quran"
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                                fontFamily: isEn ? 'var(--font-lateef), serif' : "var(--font-cairo), 'Cairo', sans-serif",
                                color: selectedBg.brandColor || selectedBg.accent,
                                textShadow: secondaryTextShadow,
                                fontSize: `${Math.round((isEn ? 50 : 38) * photoFooterScale)}px`,
                                fontWeight: 700,
                                lineHeight: 1.25,
                                textAlign: 'center',
                                textDecoration: 'none',
                            }}
                            dir={isEn ? 'ltr' : 'rtl'}
                        >
                            {isEn ? 'Mushaf ahmed & Laila' : 'مصحف أحمد وليلى'}
                        </a>
                        {customText ? (
                            <span
                                style={{
                                    fontFamily: selectedFont,
                                    color: textColor,
                                    textShadow: secondaryTextShadow,
                                    fontSize: `${Math.round(48 * photoFooterScale)}px`,
                                    fontWeight: 600,
                                    maxWidth: '82%',
                                    textAlign: 'center',
                                    lineHeight: 1.25,
                                    opacity: 0.94,
                                    overflowWrap: 'anywhere',
                                    wordBreak: 'break-word',
                                }}
                            >
                                {customText}
                            </span>
                        ) : null}
                    </div>
                </div>
            </div>
        </div>
    );
};

export const ShareHiddenCaptureNodes: React.FC<ShareHiddenCaptureNodesProps> = ({
    pageChunks,
    userRatio,
    selectedBg,
    selectedFrame,
    selectedFont,
    textColor,
    bismillahColor,
    customText,
    showBismillah,
    isMushafLikeMode,
    shareType,
    isEn,
    quranPagePalette,
    quranSurahBannerUrl,
    shareDesignAssets,
    hiddenImageCaptureRef,
    hiddenCapturePagesRef,
    getAyahText,
    getSurahName,
    getExplanationText,
}) => {
    return (
        <>
            {/* Hidden capture elements for High Quality Image & Page Share (Exact 1080x1920 Story format) */}
            <div style={{ position: 'fixed', left: '-9999px', top: '-9999px', pointerEvents: 'none' }} aria-hidden="true">
                {pageChunks.map((chunk, chunkIdx) => (
                    <HiddenCaptureChunk
                        key={`capture-chunk-${chunkIdx}`}
                        chunk={chunk}
                        chunkIdx={chunkIdx}
                        containerRef={
                            chunkIdx === 0
                                ? hiddenImageCaptureRef
                                : (el) => {
                                      hiddenCapturePagesRef.current[chunkIdx] = el;
                                  }
                        }
                        userRatio={userRatio}
                        selectedBg={selectedBg}
                        selectedFrame={selectedFrame}
                        selectedFont={selectedFont}
                        textColor={textColor}
                        bismillahColor={bismillahColor}
                        customText={customText}
                        showBismillah={showBismillah}
                        isMushafLikeMode={isMushafLikeMode}
                        shareType={shareType}
                        isEn={isEn}
                        quranPagePalette={quranPagePalette}
                        quranSurahBannerUrl={quranSurahBannerUrl}
                        shareDesignAssets={shareDesignAssets}
                        getAyahText={getAyahText}
                        getSurahName={getSurahName}
                        getExplanationText={getExplanationText}
                    />
                ))}
            </div>
        </>
    );
};
