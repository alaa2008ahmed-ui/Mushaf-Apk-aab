import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Type, Palette, Highlighter, X, Check } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { resolveQuranModalPalette } from './modalThemeUtils';
import {
    ColorToggleField,
    COLOR_TOGGLE_TOOLTIP_DURATION_MS,
    getColorToggleTooltipText,
    hasUsedColorToggleTooltip,
    markColorToggleTooltipUsed,
} from './colorToggleTooltipUtils';

interface AyahContextMenuProps {
    isOpen: boolean;
    tempSettings: any;
    ayahContextColorField: 'textColor' | 'bgColor' | 'highlightTextColor' | null;
    setAyahContextColorField: (field: 'textColor' | 'bgColor' | 'highlightTextColor' | null) => void;
    setAyahContextMenu: React.Dispatch<React.SetStateAction<any>>;
    onTempSettingsChange?: (newSettings: any, fieldChanged?: 'textColor' | 'bgColor' | 'highlightTextColor' | 'applyBgToBarsAndHeader' | 'applyTextToBarsAndHeader') => void;
    renderCheckerboard: (color: string) => React.CSSProperties;
    PREDEFINED_COLORS: string[];
    currentTheme: any;
    isLandscape?: boolean;
    tooltipScopeKey?: string;
}

const AyahContextMenu: React.FC<AyahContextMenuProps> = ({
    isOpen,
    tempSettings,
    ayahContextColorField,
    setAyahContextColorField,
    setAyahContextMenu,
    onTempSettingsChange,
    renderCheckerboard,
    PREDEFINED_COLORS,
    currentTheme,
    isLandscape,
    tooltipScopeKey
}) => {
    const { language, dir } = useLanguage();
    const isEn = language === 'en';
    const [activeTooltipField, setActiveTooltipField] = useState<ColorToggleField | null>(null);
    const tooltipTimerRef = useRef<number | null>(null);

    const clearTooltipTimer = useCallback(() => {
        if (tooltipTimerRef.current !== null) {
            window.clearTimeout(tooltipTimerRef.current);
            tooltipTimerRef.current = null;
        }
    }, []);

    const hideTooltip = useCallback(() => {
        clearTooltipTimer();
        setActiveTooltipField(null);
    }, [clearTooltipTimer]);

    const showTooltipForField = useCallback((field: ColorToggleField) => {
        clearTooltipTimer();
        if (hasUsedColorToggleTooltip(field, tooltipScopeKey)) {
            setActiveTooltipField(null);
            return;
        }
        setActiveTooltipField(field);
        tooltipTimerRef.current = window.setTimeout(() => {
            tooltipTimerRef.current = null;
            setActiveTooltipField(null);
        }, COLOR_TOGGLE_TOOLTIP_DURATION_MS);
    }, [clearTooltipTimer, tooltipScopeKey]);

    useEffect(() => {
        if (!isOpen) {
            hideTooltip();
        }
    }, [isOpen, hideTooltip]);

    useEffect(() => {
        if (ayahContextColorField !== 'textColor' && ayahContextColorField !== 'bgColor') {
            hideTooltip();
        }
    }, [ayahContextColorField, hideTooltip]);

    useEffect(() => {
        return () => {
            clearTooltipTimer();
        };
    }, [clearTooltipTimer]);

    if (!isOpen) return null;

    const p = resolveQuranModalPalette(currentTheme, tempSettings);

    return (
        <div className={`fixed inset-0 z-[1200] bg-black/55 flex items-center justify-center ${isLandscape ? 'p-2' : 'p-4'}`} onClick={() => {
            hideTooltip();
            setAyahContextMenu((prev: any) => ({...prev, isOpen: false}));
        }}>
            <div 
                dir={dir}
                className={`ayah-context-menu modal-skinned madinah-enlarged-popup settings-3d-adia-scope ${p.isDark ? 'settings-3d-dark quran-3d-dark' : ''} ${isLandscape ? 'w-[54%] max-w-[330px] max-h-[85%]' : 'w-full max-w-[325px] max-h-[78dvh]'} rounded-3xl flex flex-col pointer-events-auto overflow-hidden border-0`} 
                style={{ 
                    fontFamily: p.fontFamily,
                    backgroundColor: p.modalBg,
                    color: p.modalText,
                    border: 'none',
                    outline: 'none',
                }}
                onClick={e => e.stopPropagation()}
            >
                {/* Canonical Raised Header */}
                <div className={isLandscape ? "p-2.5 pb-1.5 shrink-0" : "p-3.5 pb-2 shrink-0"}>
                    <div 
                        className={`${isLandscape ? 'py-1.5 px-3 rounded-xl' : 'py-2.5 px-3.5 rounded-2xl'} flex items-center justify-between quran-raised-card border-0`}
                        style={{
                            backgroundColor: p.headerBg,
                        }}
                    >
                        <span className={`ayah-context-title ${isLandscape ? 'text-xs' : 'text-xs sm:text-sm'} font-black tracking-wide`} style={{ color: p.headerAccent }}>
                            {isEn ? "Colors & Customization" : "الألوان والتخصيص"}
                        </span>
                        <button 
                            type="button"
                            onClick={() => {
                                hideTooltip();
                                setAyahContextMenu((prev: any) => ({...prev, isOpen: false}));
                            }} 
                            className={`${isLandscape ? 'w-7 h-7' : 'w-8 h-8'} quran-raised-btn rounded-full flex items-center justify-center border-0 cursor-pointer`}
                            style={{ backgroundColor: p.closeBg, color: p.headerAccent }}
                            aria-label={isEn ? "Close" : "إغلاق"}
                        >
                            <X size={isLandscape ? 14 : 16} />
                        </button>
                    </div>
                </div>

                <div className={`${isLandscape ? 'p-2.5 pt-1.5 pb-3 space-y-2.5' : 'p-3.5 pt-2 pb-4 space-y-3.5'} overflow-y-auto flex-1 min-h-0 custom-scrollbar`}>
                    {/* Colors Section */}
                    <div className={isLandscape ? "space-y-2.5" : "space-y-3"}>
                        <div
                            className={`${isLandscape ? 'p-2.5 rounded-xl' : 'p-3.5 rounded-2xl'} border-0 quran-raised-card`}
                            style={{
                                backgroundColor: p.cardBg,
                                color: p.cardText,
                            }}
                        >
                        <div className={`grid grid-cols-3 ${isLandscape ? 'gap-2' : 'gap-3'}`}>
                            {[
                                { id: 'textColor', label: isEn ? 'Text' : 'النص', icon: <Type size={14} /> },
                                { id: 'bgColor', label: isEn ? 'Background' : 'الخلفية', icon: <Palette size={14} /> },
                                { id: 'highlightTextColor', label: isEn ? 'Highlight' : 'التحديد', icon: <Highlighter size={14} /> }
                            ].map(field => {
                                const isFieldActive = ayahContextColorField === field.id;
                                const fieldColorValue = tempSettings[field.id] || (
                                    field.id === 'highlightTextColor' 
                                        ? (currentTheme?.highlightText || p.accentColor) 
                                        : field.id === 'textColor'
                                            ? (currentTheme?.text || '#000000')
                                            : (currentTheme?.bg || '#ffffff')
                                );

                                return (
                                    <div 
                                        key={field.id} 
                                        className={`flex flex-col ${isLandscape ? 'gap-1' : 'gap-1.5'} items-center`}
                                    >
                                        <span 
                                            className={`ayah-context-field-label ${isLandscape ? 'text-[11px]' : 'text-xs'} font-bold text-center transition-colors select-none`}
                                            style={{ 
                                                color: isFieldActive ? p.headerAccent : p.mutedText
                                            }}
                                        >
                                            {field.label}
                                        </span>
                                        <button 
                                            type="button"
                                            onClick={() => {
                                                const nextField = isFieldActive ? null : (field.id as 'textColor' | 'bgColor' | 'highlightTextColor');
                                                setAyahContextColorField(nextField);
                                                if (nextField === 'textColor' || nextField === 'bgColor') {
                                                    showTooltipForField(nextField);
                                                } else {
                                                    hideTooltip();
                                                }
                                            }}
                                            className={`${isLandscape ? 'h-9 rounded-xl' : 'h-12 rounded-2xl'} w-full relative overflow-hidden flex items-center justify-center cursor-pointer border-0 quran-raised-btn ${isFieldActive ? 'ayah-color-selected scale-[1.03] ring-2 ring-offset-1' : ''}`}
                                            style={{
                                                ...renderCheckerboard(fieldColorValue),
                                                ...(isFieldActive ? { '--tw-ring-color': p.headerAccent, '--ayah-selected-border': p.headerAccent } as React.CSSProperties : {}),
                                            }}
                                            aria-label={field.label}
                                        >
                                            {isFieldActive && (
                                                <div className="relative z-10 flex items-center justify-center">
                                                    <div 
                                                        className={`${isLandscape ? 'w-5 h-5' : 'w-6 h-6'} rounded-full flex items-center justify-center border border-white/80`}
                                                        style={{ 
                                                            backgroundColor: p.selectedBg, 
                                                            color: p.selectedText 
                                                        }}
                                                    >
                                                        <Check size={isLandscape ? 11 : 14} className="stroke-[3]" />
                                                    </div>
                                                </div>
                                            )}
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                        </div>

                        {ayahContextColorField && (
                            <div 
                                className={`${isLandscape ? 'p-2.5 rounded-2xl' : 'p-3.5 rounded-2xl'} border-0 quran-raised-card`}
                                style={{
                                    backgroundColor: p.cardBg,
                                    color: p.cardText,
                                }}
                            >
                                <div className={`flex justify-between items-center gap-2 ${isLandscape ? 'mb-1.5' : 'mb-2.5'}`}>
                                    <span className={`ayah-context-picker-title ${isLandscape ? 'text-[10px]' : 'text-[11px]'} font-bold`} style={{ color: p.headerAccent }}>
                                        {isEn 
                                            ? `Select ${ayahContextColorField === 'bgColor' ? 'background' : ayahContextColorField === 'textColor' ? 'text' : 'highlight'} color` 
                                            : `اختر لون ${ayahContextColorField === 'bgColor' ? 'الخلفية' : ayahContextColorField === 'textColor' ? 'النص' : 'التحديد'}`}
                                    </span>
                                    {(ayahContextColorField === 'bgColor' || ayahContextColorField === 'textColor') && (() => {
                                        const isBgField = ayahContextColorField === 'bgColor';
                                        const settingKey = isBgField ? 'applyBgToBarsAndHeader' : 'applyTextToBarsAndHeader';
                                        const isApplyAll = Boolean(tempSettings?.[settingKey]);
                                        const labelText = isBgField
                                            ? (isEn ? 'Apply background to toolbars and surah header' : 'تطبيق لون الخلفية على الأشرطة العلوية والسفلية ورأس السورة')
                                            : (isEn ? 'Apply text color to toolbar buttons and surah header text' : 'تطبيق لون النص على نصوص وأيقونات الأشرطة ونصوص رأس السورة');
                                        const tooltipText = getColorToggleTooltipText(ayahContextColorField, isEn);
                                        const showToggleTooltip = activeTooltipField === ayahContextColorField;
                                        const tooltipBorderColor = p.isDark ? 'rgba(255, 255, 255, 0.24)' : 'rgba(255, 255, 255, 0.38)';
                                        return (
                                            <div className="relative shrink-0">
                                                {showToggleTooltip && (
                                                    <div
                                                        role="status"
                                                        aria-live="polite"
                                                        className={`pointer-events-none select-none absolute bottom-full ${isLandscape ? 'mb-1.5' : 'mb-2'} ${isEn ? 'right-0' : 'left-0'} z-30`}
                                                    >
                                                        <div
                                                            className={`relative whitespace-nowrap rounded-xl ${isLandscape ? 'px-2 py-1 text-[10.5px]' : 'px-2.5 py-1 text-[11.5px]'} font-bold leading-tight`}
                                                            style={{
                                                                backgroundColor: p.selectedBg,
                                                                color: p.selectedText,
                                                                border: `1px solid ${tooltipBorderColor}`,
                                                                boxShadow: p.isDark
                                                                    ? '0 8px 20px rgba(0, 0, 0, 0.72)'
                                                                    : '0 6px 16px rgba(15, 23, 42, 0.22)',
                                                            }}
                                                        >
                                                            {tooltipText}
                                                            <span
                                                                aria-hidden="true"
                                                                className={`absolute -bottom-1 ${isEn ? 'right-4' : 'left-4'} w-2 h-2 rotate-45`}
                                                                style={{
                                                                    backgroundColor: p.selectedBg,
                                                                    borderRight: `1px solid ${tooltipBorderColor}`,
                                                                    borderBottom: `1px solid ${tooltipBorderColor}`,
                                                                }}
                                                            />
                                                        </div>
                                                    </div>
                                                )}
                                                <button
                                                    type="button"
                                                    role="switch"
                                                    aria-checked={isApplyAll}
                                                    aria-label={labelText}
                                                    title={labelText}
                                                    onClick={() => {
                                                        markColorToggleTooltipUsed(ayahContextColorField, tooltipScopeKey);
                                                        hideTooltip();
                                                        const nextVal = !isApplyAll;
                                                        const newTempSettings = { ...tempSettings, [settingKey]: nextVal };
                                                        setAyahContextMenu((prev: any) => ({
                                                            ...prev,
                                                            tempSettings: newTempSettings
                                                        }));
                                                        if (onTempSettingsChange) {
                                                            onTempSettingsChange(newTempSettings, settingKey);
                                                        }
                                                    }}
                                                    className="app-3d-switch-track border-0 relative w-10 h-5 rounded-full transition-colors duration-200 shrink-0 p-0.5 cursor-pointer flex items-center"
                                                    style={{ backgroundColor: isApplyAll ? p.selectedBg : (p.isDark ? '#3f3f46' : '#d1d5db') }}
                                                >
                                                    <div
                                                        className={`app-3d-switch-thumb w-4 h-4 rounded-full bg-white transition-transform duration-200 ${
                                                            isApplyAll ? (isEn ? 'translate-x-5' : '-translate-x-5') : 'translate-x-0'
                                                        }`}
                                                    />
                                                </button>
                                            </div>
                                        );
                                    })()}
                                </div>
                                <div className={`grid ${isLandscape ? 'grid-cols-8 gap-1.5' : 'grid-cols-6 gap-2.5'}`}>
                                    {PREDEFINED_COLORS.map(c => {
                                        const isSelected = tempSettings[ayahContextColorField!] === c;
                                        return (
                                            <button
                                                type="button"
                                                key={c}
                                                onClick={() => {
                                                    const currentField = ayahContextColorField!;
                                                    const newTempSettings = { ...tempSettings, [currentField]: c };
                                                    setAyahContextMenu((prev: any) => ({
                                                        ...prev,
                                                        tempSettings: newTempSettings
                                                    }));
                                                    if (onTempSettingsChange) {
                                                        onTempSettingsChange(newTempSettings, currentField);
                                                    }
                                                }}
                                                className={`${isLandscape ? 'h-6.5 rounded-lg' : 'h-8 rounded-xl'} relative flex items-center justify-center border-0 quran-raised-btn ${isSelected ? 'ayah-color-selected scale-105 ring-2 ring-offset-1' : ''}`}
                                                style={{
                                                    ...renderCheckerboard(c),
                                                    ...(isSelected ? { '--tw-ring-color': p.headerAccent, '--ayah-selected-border': p.headerAccent } as React.CSSProperties : {}),
                                                }}
                                            >
                                                {isSelected && (
                                                    <div 
                                                        className={`${isLandscape ? 'w-3.5 h-3.5' : 'w-4 h-4'} rounded-full flex items-center justify-center border border-white/80`}
                                                        style={{ 
                                                            backgroundColor: p.selectedBg, 
                                                            color: p.selectedText 
                                                        }}
                                                    >
                                                        <Check size={isLandscape ? 9 : 10} className="stroke-[3]" />
                                                    </div>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AyahContextMenu;
