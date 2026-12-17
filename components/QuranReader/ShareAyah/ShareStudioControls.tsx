import React, { useState, useMemo, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Check, Minus, Plus } from 'lucide-react';
import { toArabic } from '../constants';
import {
    PHOTO_PACKS,
    PhotoPackId,
    SHARE_DESIGN_BGS,
    SHARE_FONTS,
    ShareBgOption,
    ShareStudioPalette,
    TEXT_COLORS,
} from './shareStudioConstants';
import { getPhotoDesignThumbUrl, prewarmPhotoShareThumbnails } from '../../../utils/share/shareCardDesignsPhotos';

interface BismillahColorPickerButtonProps {
    bismillahColor: string | null;
    setBismillahColor: React.Dispatch<React.SetStateAction<string | null>>;
    defaultColor: string;
    isEn: boolean;
    palette: ShareStudioPalette;
    disabled?: boolean;
}

export const BismillahColorPickerButton: React.FC<BismillahColorPickerButtonProps> = ({
    bismillahColor,
    setBismillahColor,
    defaultColor,
    isEn,
    palette,
    disabled = false,
}) => {
    const [isOpen, setIsOpen] = useState(false);
    const btnRef = useRef<HTMLButtonElement>(null);
    const [popoverPos, setPopoverPos] = useState<{ left: number; bottom: number }>({ left: 12, bottom: 72 });
    const activeColor = bismillahColor || defaultColor;
    const { accentBg, surfaceBg, flatNeutralBorder, tactileNeutralShadow } = palette;

    const updatePosition = () => {
        const el = btnRef.current;
        if (!el || typeof window === 'undefined') return;
        const rect = el.getBoundingClientRect();
        const menuWidth = 196;
        const margin = 10;
        const preferredLeft = rect.left + rect.width / 2 - menuWidth / 2;
        const clampedLeft = Math.max(margin, Math.min(window.innerWidth - menuWidth - margin, preferredLeft));
        const bottom = Math.max(margin, window.innerHeight - rect.top + 8);
        setPopoverPos({ left: clampedLeft, bottom });
    };

    useEffect(() => {
        if (!isOpen) return;
        updatePosition();
        const handleReposition = () => updatePosition();
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                setIsOpen(false);
            }
        };
        window.addEventListener('resize', handleReposition);
        window.addEventListener('scroll', handleReposition, true);
        window.addEventListener('keydown', handleKeyDown, true);
        return () => {
            window.removeEventListener('resize', handleReposition);
            window.removeEventListener('scroll', handleReposition, true);
            window.removeEventListener('keydown', handleKeyDown, true);
        };
    }, [isOpen]);

    useEffect(() => {
        if (disabled && isOpen) {
            setIsOpen(false);
        }
    }, [disabled, isOpen]);

    return (
        <>
            <button
                ref={btnRef}
                type="button"
                disabled={disabled}
                aria-disabled={disabled}
                onClick={(e) => {
                    e.stopPropagation();
                    if (disabled) return;
                    if (!isOpen) updatePosition();
                    setIsOpen((prev) => !prev);
                }}
                className={`w-7 h-7 rounded-full shrink-0 transition-opacity ${
                    disabled
                        ? 'opacity-35 grayscale cursor-default pointer-events-none'
                        : 'cursor-pointer transition-transform active:scale-90'
                }`}
                style={{
                    backgroundColor: activeColor,
                    border: !disabled && isOpen
                        ? `2.5px solid ${accentBg}`
                        : '2px solid rgba(148,163,184,0.65)',
                    boxShadow: disabled ? 'none' : tactileNeutralShadow,
                }}
                title={isEn ? 'Bismillah color' : 'لون البسملة'}
                aria-label={isEn ? 'Bismillah color' : 'لون البسملة'}
                aria-expanded={!disabled && isOpen}
            />
            {!disabled && isOpen && typeof document !== 'undefined' && createPortal(
                <>
                    <div
                        role="presentation"
                        className="fixed inset-0 z-[1900] bg-transparent"
                        style={{ touchAction: 'none' }}
                        onPointerDown={(e) => {
                            e.stopPropagation();
                        }}
                        onMouseDown={(e) => {
                            e.stopPropagation();
                        }}
                        onTouchStart={(e) => {
                            e.stopPropagation();
                        }}
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setIsOpen(false);
                        }}
                    />
                    <div
                        className="fixed z-[1910] p-2.5 rounded-2xl animate-fadeIn"
                        style={{
                            left: `${popoverPos.left}px`,
                            bottom: `${popoverPos.bottom}px`,
                            width: '196px',
                            backgroundColor: surfaceBg,
                            border: flatNeutralBorder,
                            boxShadow: '0 10px 28px rgba(0, 0, 0, 0.22)',
                        }}
                        onPointerDown={(e) => e.stopPropagation()}
                        onMouseDown={(e) => e.stopPropagation()}
                        onTouchStart={(e) => e.stopPropagation()}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="grid grid-cols-5 gap-2 place-items-center" dir="ltr">
                            {TEXT_COLORS.map((color) => {
                                const isSelected = activeColor.toLowerCase() === color.toLowerCase();
                                return (
                                    <button
                                        key={color}
                                        type="button"
                                        onClick={(e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            setBismillahColor(color);
                                        }}
                                        className={`w-7 h-7 rounded-full shrink-0 cursor-pointer transition-transform active:scale-90 ${
                                            isSelected ? 'scale-110' : 'opacity-90 hover:opacity-100'
                                        }`}
                                        style={{
                                            backgroundColor: color,
                                            border: isSelected
                                                ? `2.5px solid ${accentBg}`
                                                : '1.5px solid rgba(148,163,184,0.45)',
                                            boxShadow: 'none',
                                        }}
                                        aria-label={color}
                                    />
                                );
                            })}
                        </div>
                    </div>
                </>,
                document.body
            )}
        </>
    );
};

interface ShareCustomizationPanelProps {
    selectedFont: string;
    setSelectedFont: React.Dispatch<React.SetStateAction<string>>;
    fontSize: number;
    setFontSize: React.Dispatch<React.SetStateAction<number>>;
    textColor: string;
    setTextColor: React.Dispatch<React.SetStateAction<string>>;
    bismillahColor: string | null;
    setBismillahColor: React.Dispatch<React.SetStateAction<string | null>>;
    defaultBismillahColor: string;
    customText: string;
    setCustomText: React.Dispatch<React.SetStateAction<string>>;
    showBismillah: boolean;
    setShowBismillah: React.Dispatch<React.SetStateAction<boolean>>;
    isEn: boolean;
    palette: ShareStudioPalette;
}

export const ShareCustomizationPanel: React.FC<ShareCustomizationPanelProps> = ({
    selectedFont,
    setSelectedFont,
    fontSize,
    setFontSize,
    textColor,
    setTextColor,
    bismillahColor,
    setBismillahColor,
    defaultBismillahColor,
    customText,
    setCustomText,
    showBismillah,
    setShowBismillah,
    isEn,
    palette,
}) => {
    const {
        accentBg,
        accentText,
        surfaceBg,
        trackBg,
        textPrimary,
        textMuted,
        flatNeutralBorder,
        flatActiveBorder,
        tactileNeutralShadow,
        tactileActiveShadow,
        tactileInsetShadow,
    } = palette;

    return (
        <div className="space-y-2.5">
            {/* Font Family Row */}
            <div>
                <div className="flex items-center gap-2 overflow-x-auto py-1 px-0.5 hide-scrollbar">
                    {SHARE_FONTS.map((font) => {
                        const isSelected = selectedFont === font.id;
                        return (
                            <button
                                key={font.id}
                                type="button"
                                onClick={() => setSelectedFont(font.id)}
                                className="px-3 py-2 rounded-xl shrink-0 border-0 transition-transform active:scale-95 text-xs font-bold cursor-pointer whitespace-nowrap"
                                style={{
                                    fontFamily: 'var(--font-ui)',
                                    backgroundColor: isSelected ? accentBg : surfaceBg,
                                    color: isSelected ? accentText : textPrimary,
                                    border: isSelected ? flatActiveBorder : flatNeutralBorder,
                                    boxShadow: isSelected ? tactileActiveShadow : tactileNeutralShadow,
                                }}
                            >
                                {font.name}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Size Stepper + Color Swatches Row */}
            <div className="flex items-center gap-2.5">
                <div
                    className="flex items-center gap-1.5 p-1.5 rounded-xl shrink-0"
                    style={{ backgroundColor: trackBg, border: flatNeutralBorder, boxShadow: tactileInsetShadow }}
                >
                    <button
                        type="button"
                        onClick={() => setFontSize((prev) => Math.max(12, prev - 2))}
                        className="w-8 h-8 rounded-lg flex items-center justify-center border-0 cursor-pointer active:translate-y-0.5 active:scale-95 transition-all"
                        style={{ backgroundColor: surfaceBg, color: textPrimary, border: flatNeutralBorder, boxShadow: tactileNeutralShadow }}
                        title={isEn ? 'Decrease font size' : 'تصغير الخط'}
                    >
                        <Minus size={14} strokeWidth={2.5} />
                    </button>
                    <span className="text-xs font-black min-w-[28px] text-center tabular-nums" style={{ color: textPrimary }}>
                        {fontSize}
                    </span>
                    <button
                        type="button"
                        onClick={() => setFontSize((prev) => Math.min(48, prev + 2))}
                        className="w-8 h-8 rounded-lg flex items-center justify-center border-0 cursor-pointer active:translate-y-0.5 active:scale-95 transition-all"
                        style={{ backgroundColor: surfaceBg, color: textPrimary, border: flatNeutralBorder, boxShadow: tactileNeutralShadow }}
                        title={isEn ? 'Increase font size' : 'تكبير الخط'}
                    >
                        <Plus size={14} strokeWidth={2.5} />
                    </button>
                </div>

                <div
                    className="flex-1 flex items-center gap-2 overflow-x-auto px-2.5 py-2 rounded-xl hide-scrollbar"
                    style={{ backgroundColor: trackBg, border: flatNeutralBorder, boxShadow: tactileInsetShadow }}
                >
                    {TEXT_COLORS.map((color) => {
                        const isSelected = textColor === color;
                        return (
                            <button
                                key={color}
                                type="button"
                                onClick={() => setTextColor(color)}
                                className={`w-6 h-6 rounded-full shrink-0 cursor-pointer transition-transform active:scale-90 ${
                                    isSelected ? 'scale-120' : 'opacity-90 hover:opacity-100'
                                }`}
                                style={{
                                    backgroundColor: color,
                                    border: isSelected ? `2.5px solid ${accentBg}` : '1.5px solid rgba(148,163,184,0.45)',
                                    boxShadow: 'none',
                                }}
                            />
                        );
                    })}
                </div>
            </div>

            {/* Optional Custom Caption Input + Bismillah Toggle */}
            <div className="flex items-center gap-2">
                <input
                    type="text"
                    value={customText}
                    onChange={(e) => setCustomText(e.target.value)}
                    placeholder={isEn ? 'Optional note / caption...' : 'نص إضافي يظهر أسفل البطاقة (اختياري)...'}
                    className="flex-1 min-w-0 px-3 py-2.5 text-xs font-semibold rounded-xl outline-none transition-all border-0"
                    style={{
                        backgroundColor: trackBg,
                        color: textPrimary,
                        border: flatNeutralBorder,
                        boxShadow: tactileInsetShadow,
                    }}
                    maxLength={50}
                    dir={isEn ? 'ltr' : 'rtl'}
                />
                <BismillahColorPickerButton
                    bismillahColor={bismillahColor}
                    setBismillahColor={setBismillahColor}
                    defaultColor={defaultBismillahColor}
                    isEn={isEn}
                    palette={palette}
                    disabled={!showBismillah}
                />
                <button
                    type="button"
                    onClick={() => setShowBismillah((prev) => !prev)}
                    className="px-3 py-2.5 rounded-xl text-xs font-extrabold shrink-0 border-0 cursor-pointer transition-all active:scale-95 whitespace-nowrap"
                    style={{
                        backgroundColor: showBismillah ? accentBg : surfaceBg,
                        color: showBismillah ? accentText : textMuted,
                        border: showBismillah ? flatActiveBorder : flatNeutralBorder,
                        boxShadow: showBismillah ? tactileActiveShadow : tactileNeutralShadow,
                    }}
                    title={isEn ? (showBismillah ? 'Hide Bismillah' : 'Show Bismillah') : (showBismillah ? 'إخفاء البسملة من التصميم' : 'إظهار البسملة في التصميم')}
                    aria-pressed={showBismillah}
                >
                    {isEn ? 'Bismillah' : 'البسملة'}
                </button>
            </div>
        </div>
    );
};

interface ShareBackgroundGalleryProps {
    selectedBg: ShareBgOption;
    handleSelectBg: (bg: ShareBgOption) => void;
    shareDesignThumbs: Record<string, string>;
    isEn: boolean;
    palette: ShareStudioPalette;
    maxGridHeightClass?: string;
    compact?: boolean;
    stripOnly?: boolean;
    filter?: PhotoPackId | 'islamic' | 'all';
    onFilterChange?: (filter: PhotoPackId | 'islamic' | 'all') => void;
}

export const ShareBackgroundGallery: React.FC<ShareBackgroundGalleryProps> = ({
    selectedBg,
    handleSelectBg,
    shareDesignThumbs,
    isEn,
    palette,
    maxGridHeightClass = 'max-h-[215px]',
    compact = false,
    stripOnly = false,
    filter: controlledFilter,
    onFilterChange,
}) => {
    const [internalFilter, setInternalFilter] = useState<PhotoPackId | 'islamic' | 'all'>(() =>
        selectedBg.photoPack ? selectedBg.photoPack : 'all'
    );
    const filter = controlledFilter ?? internalFilter;
    const setFilter = onFilterChange ?? setInternalFilter;
    const filterRowRef = useRef<HTMLDivElement>(null);
    const activeFilterRef = useRef<HTMLButtonElement>(null);
    const thumbsRowRef = useRef<HTMLDivElement>(null);
    const activeThumbRef = useRef<HTMLButtonElement>(null);
    const lastInstantKeyRef = useRef<string | null>(null);

    useEffect(() => {
        if (filter.startsWith('photo_')) {
            prewarmPhotoShareThumbnails(filter as PhotoPackId);
        }
    }, [filter]);

    React.useLayoutEffect(() => {
        const centerHorizontallyInstant = (container: HTMLDivElement | null, target: HTMLElement | null) => {
            if (!container || !target) return false;
            const cRect = container.getBoundingClientRect();
            const tRect = target.getBoundingClientRect();
            if (cRect.width <= 0 || tRect.width <= 0) return false;
            const delta = (tRect.left + tRect.width / 2) - (cRect.left + cRect.width / 2);
            if (Math.abs(delta) > 1) {
                container.scrollLeft += delta;
            }
            return true;
        };

        const instantKey = `${compact ? '1' : '0'}:${stripOnly ? '1' : '0'}:${filter}`;
        const needsInstant = lastInstantKeyRef.current !== instantKey;
        lastInstantKeyRef.current = instantKey;

        if (!compact && !stripOnly) {
            if (needsInstant && activeThumbRef.current) {
                activeThumbRef.current.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' });
            }
            return;
        }

        const positionInstant = () => {
            centerHorizontallyInstant(filterRowRef.current, activeFilterRef.current);
            centerHorizontallyInstant(thumbsRowRef.current, activeThumbRef.current);
        };

        if (needsInstant) {
            positionInstant();
            const rafId = requestAnimationFrame(positionInstant);
            return () => cancelAnimationFrame(rafId);
        }

        activeThumbRef.current?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    }, [compact, stripOnly, filter, selectedBg.id]);

    const {
        accentBg,
        accentText,
        surfaceBg,
        trackBg,
        textPrimary,
        textMuted,
        flatNeutralBorder,
        flatActiveBorder,
    } = palette;

    const filteredBgs = useMemo(() => {
        if (filter.startsWith('photo_')) return SHARE_DESIGN_BGS.filter((bg) => bg.photoPack === filter);
        if (filter === 'islamic') return SHARE_DESIGN_BGS.filter((bg) => !bg.isPhoto);
        return SHARE_DESIGN_BGS;
    }, [filter]);

    const filterOptions: { id: PhotoPackId | 'islamic' | 'all'; label: string }[] = [
        ...PHOTO_PACKS.map((p) => ({ id: p.id, label: isEn ? p.nameEn : p.nameAr })),
        { id: 'islamic', label: isEn ? 'Islamic Art' : 'تصاميم إسلامية' },
        { id: 'all', label: isEn ? 'All' : 'الكل' },
    ];

    return (
        <div className={stripOnly ? '' : compact ? 'space-y-1.5' : 'space-y-2.5'}>
            {!stripOnly && (
                <div
                    ref={filterRowRef}
                    className={`flex items-center gap-1 overflow-x-auto hide-scrollbar overscroll-x-contain touch-pan-x rounded-xl ${compact ? 'p-0.5' : 'p-1'}`}
                    style={{ backgroundColor: trackBg, border: flatNeutralBorder, scrollBehavior: 'auto' }}
                >
                    {filterOptions.map((opt) => {
                        const isActive = filter === opt.id;
                        return (
                            <button
                                key={opt.id}
                                ref={isActive ? activeFilterRef : undefined}
                                type="button"
                                onClick={() => setFilter(opt.id)}
                                className={`rounded-lg font-extrabold border-0 cursor-pointer transition-all active:scale-95 whitespace-nowrap shrink-0 ${
                                    compact ? 'py-1 px-2 text-[11.5px]' : 'py-1.5 px-2.5 text-[12.5px]'
                                }`}
                                style={{
                                    backgroundColor: isActive ? accentBg : surfaceBg,
                                    color: isActive ? accentText : textMuted,
                                    border: isActive ? flatActiveBorder : '1px solid transparent',
                                }}
                            >
                                {opt.label}
                            </button>
                        );
                    })}
                </div>
            )}

            <div
                ref={thumbsRowRef}
                className={
                    stripOnly || compact
                        ? 'flex items-center gap-1.5 overflow-x-auto px-0.5 py-0.5 hide-scrollbar overscroll-x-contain touch-pan-x'
                        : `grid grid-cols-5 gap-2 overflow-y-auto px-0.5 py-1 hide-scrollbar ${maxGridHeightClass}`
                }
                style={stripOnly || compact ? { scrollBehavior: 'auto' } : undefined}
            >
                {filteredBgs.map((bg) => {
                    const isSelected = selectedBg.id === bg.id;
                    const thumbSrc =
                        bg.isPhoto && bg.designId
                            ? getPhotoDesignThumbUrl(bg.designId)
                            : bg.designId
                            ? shareDesignThumbs[bg.designId]
                            : '';

                    return (
                        <button
                            key={bg.id}
                            ref={isSelected ? activeThumbRef : undefined}
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                handleSelectBg(bg);
                            }}
                            className={`relative rounded-xl overflow-hidden p-0 border-0 cursor-pointer transition-transform active:scale-95 ${
                                stripOnly ? 'w-[48px] h-[48px] shrink-0' : compact ? 'w-[52px] h-[52px] shrink-0' : 'aspect-square'
                            }`}
                            style={{
                                backgroundImage: thumbSrc ? undefined : bg.value,
                                backgroundSize: 'cover',
                                backgroundPosition: 'center',
                                boxShadow: isSelected
                                    ? `0 0 0 2.5px ${accentBg}`
                                    : 'inset 0 0 0 1px rgba(148,163,184,0.28)',
                            }}
                            title={isEn ? bg.nameEn || bg.name : bg.name}
                            aria-label={isEn ? bg.nameEn || bg.name : bg.name}
                            aria-pressed={isSelected}
                        >
                            {thumbSrc ? (
                                <img
                                    src={thumbSrc}
                                    alt=""
                                    className="w-full h-full object-cover select-none pointer-events-none block"
                                    loading="eager"
                                    decoding="sync"
                                />
                            ) : (
                                <span
                                    className="block w-full h-full"
                                    style={{ backgroundImage: bg.value, backgroundSize: 'cover' }}
                                />
                            )}
                            {isSelected && (
                                <span
                                    className="absolute top-1 right-1 w-4 h-4 rounded-full flex items-center justify-center shadow-sm"
                                    style={{
                                        backgroundColor: accentBg,
                                        color: accentText,
                                    }}
                                >
                                    <Check size={10} strokeWidth={3} />
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>
            {!compact && !stripOnly && (
                <p className="text-[11px] font-bold text-center truncate" style={{ color: textPrimary }}>
                    {isEn ? selectedBg.nameEn || selectedBg.name : selectedBg.name}
                </p>
            )}
        </div>
    );
};

interface SharePrimaryCTAProps {
    shareType: 'text' | 'image' | 'page' | 'audio';
    pageChunksLength: number;
    safePageIndex: number;
    isSharing: boolean;
    primaryShareLabel: string;
    handleShare: (shareMode?: 'all' | 'current') => Promise<void>;
    onClose: () => void;
    isEn: boolean;
    palette: ShareStudioPalette;
}

export const SharePrimaryCTA: React.FC<SharePrimaryCTAProps> = ({
    shareType,
    pageChunksLength,
    safePageIndex,
    isSharing,
    primaryShareLabel,
    handleShare,
    onClose,
    isEn,
    palette,
}) => {
    const {
        accentBg,
        accentText,
        surfaceBg,
        textPrimary,
        flatNeutralBorder,
        flatActiveBorder,
        tactileNeutralShadow,
        tactileActiveShadow,
    } = palette;

    return (
        <div className="flex items-center justify-center gap-2 mx-auto w-full">
            {(shareType === 'image' || shareType === 'page') && pageChunksLength > 1 ? (
                <div className="flex items-center justify-center gap-2 w-full max-w-[380px] mx-auto">
                    <button
                        type="button"
                        onClick={() => handleShare('current')}
                        disabled={isSharing}
                        className="flex-1 py-2 px-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center transition-all active:translate-y-0.5 disabled:opacity-70 border-0 cursor-pointer whitespace-nowrap"
                        style={{
                            backgroundColor: surfaceBg,
                            color: textPrimary,
                            border: flatNeutralBorder,
                            boxShadow: tactileNeutralShadow,
                        }}
                        title="مشاركة الصورة المعروضة حالياً فقط"
                    >
                        {isSharing ? (
                            <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        ) : (
                            <span>{isEn ? `Current (${safePageIndex + 1})` : `مشاركة الحالية (${toArabic(safePageIndex + 1)})`}</span>
                        )}
                    </button>
                    <button
                        type="button"
                        onClick={() => handleShare('all')}
                        disabled={isSharing}
                        className="flex-[1.15] py-2 px-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center transition-all active:translate-y-0.5 disabled:opacity-70 border-0 cursor-pointer whitespace-nowrap"
                        style={{
                            backgroundColor: accentBg,
                            color: accentText,
                            border: flatActiveBorder,
                            boxShadow: tactileActiveShadow,
                        }}
                        title={`مشاركة جميع الصور (${pageChunksLength})`}
                    >
                        {isSharing ? (
                            <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        ) : (
                            <span>{isEn ? `Share All (${pageChunksLength})` : `مشاركة الكل (${toArabic(pageChunksLength)})`}</span>
                        )}
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex-[0.8] py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center transition-all active:translate-y-0.5 border-0 cursor-pointer whitespace-nowrap"
                        style={{
                            backgroundColor: surfaceBg,
                            color: textPrimary,
                            border: flatNeutralBorder,
                            boxShadow: tactileNeutralShadow,
                        }}
                    >
                        <span>{isEn ? 'Cancel' : 'إلغاء'}</span>
                    </button>
                </div>
            ) : (
                <div className="flex items-center justify-center gap-2.5 w-full max-w-[330px] mx-auto">
                    <button
                        type="button"
                        onClick={() => handleShare('all')}
                        disabled={isSharing}
                        className="flex-[1.35] py-2 px-4 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center transition-all active:translate-y-0.5 disabled:opacity-70 border-0 cursor-pointer whitespace-nowrap"
                        style={{
                            backgroundColor: accentBg,
                            color: accentText,
                            border: flatActiveBorder,
                            boxShadow: tactileActiveShadow,
                        }}
                    >
                        {isSharing ? (
                            <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                        ) : (
                            <span>{primaryShareLabel}</span>
                        )}
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex-1 py-2 px-4 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center transition-all active:translate-y-0.5 border-0 cursor-pointer whitespace-nowrap"
                        style={{
                            backgroundColor: surfaceBg,
                            color: textPrimary,
                            border: flatNeutralBorder,
                            boxShadow: tactileNeutralShadow,
                        }}
                    >
                        <span>{isEn ? 'Cancel' : 'إلغاء'}</span>
                    </button>
                </div>
            )}
        </div>
    );
};
