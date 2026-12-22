import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Kaaba3DIcon } from './Qibla3DIcons';

const toRad = (deg: number) => (deg * Math.PI) / 180;
const toDeg = (rad: number) => (rad * 180) / Math.PI;

const computeQiblaBearing = (latitude: number, longitude: number): number => {
    const kaabaLat = 21.4225;
    const kaabaLng = 39.8262;
    const userLatRad = toRad(latitude);
    const kaabaLatRad = toRad(kaabaLat);
    const lngDiffRad = toRad(kaabaLng - longitude);
    const y = Math.sin(lngDiffRad) * Math.cos(kaabaLatRad);
    const x =
        Math.cos(userLatRad) * Math.sin(kaabaLatRad) -
        Math.sin(userLatRad) * Math.cos(kaabaLatRad) * Math.cos(lngDiffRad);
    return (toDeg(Math.atan2(y, x)) + 360) % 360;
};

export function getDarkerThemeColor(theme: any, variant?: string, isNight?: boolean): string {
    if (isNight) return '#fbbf24';

    const v = variant || theme?.homeThemeVariant || theme?.variant || (typeof theme === 'string' ? theme : null);
    if (v === 'sky') return '#0284c7';
    if (v === 'emerald') return '#047857';
    if (v === 'burgundy') return '#9f1239';
    if (v === 'gold') return '#78350f';

    if (theme?.isDark) return '#fbbf24';

    const primary = theme?.palette?.[0] || theme?.accent || theme?.primaryColor || '#d97706';

    if (primary && primary.startsWith('#')) {
        let hex = primary.replace('#', '');
        if (hex.length === 3) {
            hex = hex.split('').map((c: string) => c + c).join('');
        }
        if (hex.length === 6) {
            const r = parseInt(hex.substring(0, 2), 16);
            const g = parseInt(hex.substring(2, 4), 16);
            const b = parseInt(hex.substring(4, 6), 16);

            const darkR = Math.max(0, Math.floor(r * 0.62));
            const darkG = Math.max(0, Math.floor(g * 0.62));
            const darkB = Math.max(0, Math.floor(b * 0.62));

            return `#${darkR.toString(16).padStart(2, '0')}${darkG.toString(16).padStart(2, '0')}${darkB.toString(16).padStart(2, '0')}`;
        }
    }

    return primary || '#78350f';
}

export function getAlignedThemeColor(theme: any, variant?: string, isNight?: boolean): string {
    if (isNight) return '#10b981';
    const v = variant || theme?.homeThemeVariant || theme?.variant || (typeof theme === 'string' ? theme : null);
    if (v === 'emerald') return '#f59e0b';
    return '#10b981';
}

export type QiblaIconThemeVariant = 'gold' | 'sky' | 'emerald' | 'burgundy' | 'night';

interface QiblaIconProps {
    className?: string;
    size?: number;
    color?: string;
    disableSensor?: boolean;
    liveCompass?: boolean;
    lat?: number;
    lng?: number;
    alignedColor?: string;
    themeVariant?: QiblaIconThemeVariant;
    accentColor?: string;
    accentLightColor?: string;
    ringColor?: string;
    style?: React.CSSProperties;
}

const getQiblaIconThemePalette = (
    variant?: QiblaIconThemeVariant,
    accentOverride?: string,
    lightOverride?: string,
    ringOverride?: string
) => {
    const base = (() => {
        switch (variant) {
            case 'sky':
                return {
                    arrowFill: '#0284c7',
                    arrowHighlight: '#7dd3fc',
                    ringBorder: 'rgba(2, 132, 199, 0.36)',
                    glow: 'rgba(2, 132, 199, 0.08)',
                    stroke: '#ffffff',
                };
            case 'emerald':
                return {
                    arrowFill: '#047857',
                    arrowHighlight: '#34d399',
                    ringBorder: 'rgba(4, 120, 87, 0.36)',
                    glow: 'rgba(5, 150, 105, 0.08)',
                    stroke: '#ffffff',
                };
            case 'burgundy':
                return {
                    arrowFill: '#9f1239',
                    arrowHighlight: '#fb7185',
                    ringBorder: 'rgba(159, 18, 57, 0.36)',
                    glow: 'rgba(159, 18, 57, 0.08)',
                    stroke: '#ffffff',
                };
            case 'night':
                return {
                    arrowFill: '#f59e0b',
                    arrowHighlight: '#fef08a',
                    ringBorder: 'rgba(251, 191, 36, 0.4)',
                    glow: 'rgba(245, 158, 11, 0.12)',
                    stroke: '#18181b',
                };
            case 'gold':
            default:
                return {
                    arrowFill: '#b45309',
                    arrowHighlight: '#f59e0b',
                    ringBorder: 'rgba(180, 83, 9, 0.30)',
                    glow: 'rgba(180, 83, 9, 0.06)',
                    stroke: '#ffffff',
                };
        }
    })();

    return {
        arrowFill: accentOverride || base.arrowFill,
        arrowHighlight: lightOverride || base.arrowHighlight,
        ringBorder: ringOverride || base.ringBorder,
        glow: base.glow,
        stroke: base.stroke,
    };
};

export const QiblaIcon: React.FC<QiblaIconProps> = ({
    className = 'w-12 h-12',
    size,
    disableSensor = false,
    liveCompass = false,
    lat,
    lng,
    alignedColor = '#10b981',
    themeVariant = 'gold',
    accentColor,
    accentLightColor,
    ringColor,
    style,
}) => {
    const arrowOrbitRef = useRef<HTMLDivElement>(null);
    const hasAbsoluteRef = useRef(false);
    const unwrappedHeadingRef = useRef<number | null>(null);
    const alignedStateRef = useRef(false);
    const [isAligned, setIsAligned] = useState(false);

    const qiblaBearing = useMemo(() => {
        if (typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng)) {
            return computeQiblaBearing(lat, lng);
        }
        return null;
    }, [lat, lng]);

    useEffect(() => {
        if (!liveCompass || disableSensor || typeof window === 'undefined') {
            if (arrowOrbitRef.current) {
                arrowOrbitRef.current.style.transform = 'rotate(0deg)';
            }
            if (alignedStateRef.current) {
                alignedStateRef.current = false;
                setIsAligned(false);
            }
            return;
        }

        hasAbsoluteRef.current = false;
        unwrappedHeadingRef.current = null;

        if (arrowOrbitRef.current) {
            const initialDeg = qiblaBearing ?? 0;
            arrowOrbitRef.current.style.transform = `rotate(${initialDeg.toFixed(1)}deg)`;
        }

        const applyHeading = (rawAngle: number) => {
            let screenAngle = 0;
            if (window.screen?.orientation?.angle !== undefined) {
                screenAngle = Number(window.screen.orientation.angle) || 0;
            } else if ((window as any).orientation !== undefined) {
                screenAngle = Number((window as any).orientation) || 0;
            }

            const normalized = ((rawAngle + screenAngle) % 360 + 360) % 360;

            if (unwrappedHeadingRef.current === null) {
                unwrappedHeadingRef.current = normalized;
            } else {
                const currentMod = ((unwrappedHeadingRef.current % 360) + 360) % 360;
                const delta = ((normalized - currentMod + 540) % 360) - 180;
                // Gentle low-pass smoothing to eliminate jitter while staying responsive
                unwrappedHeadingRef.current += delta * 0.35;
            }

            // 0° points straight up (forward, directly ahead of the phone when facing Qibla)
            const targetBearing = qiblaBearing ?? 0;
            const rotationDeg = targetBearing - unwrappedHeadingRef.current;

            if (arrowOrbitRef.current) {
                arrowOrbitRef.current.style.transform = `rotate(${rotationDeg.toFixed(1)}deg)`;
            }

            if (qiblaBearing !== null) {
                const smoothedHeading = ((unwrappedHeadingRef.current % 360) + 360) % 360;
                const diff = Math.abs(((smoothedHeading - qiblaBearing + 540) % 360) - 180);
                // Hysteresis (±6° enter, ±8° exit) prevents rapid color flicker at the boundary
                const nextAligned = alignedStateRef.current ? diff <= 8 : diff <= 6;
                if (nextAligned !== alignedStateRef.current) {
                    alignedStateRef.current = nextAligned;
                    setIsAligned(nextAligned);
                }
            }
        };

        const handleAbsolute = (event: DeviceOrientationEvent) => {
            if (event.alpha === null || Number.isNaN(event.alpha)) return;
            hasAbsoluteRef.current = true;
            applyHeading((360 - event.alpha) % 360);
        };

        const handleOrientation = (event: DeviceOrientationEvent) => {
            const webkitHeading = (event as any).webkitCompassHeading;
            if (typeof webkitHeading === 'number' && !Number.isNaN(webkitHeading)) {
                hasAbsoluteRef.current = true;
                applyHeading(webkitHeading);
                return;
            }
            if (hasAbsoluteRef.current && event.absolute !== true) return;
            if (event.alpha === null || Number.isNaN(event.alpha)) return;
            if (event.absolute === true) {
                hasAbsoluteRef.current = true;
            }
            applyHeading((360 - event.alpha) % 360);
        };

        const hasAbsEvent = 'ondeviceorientationabsolute' in window;
        if (hasAbsEvent) {
            (window as any).addEventListener('deviceorientationabsolute', handleAbsolute, true);
        }
        window.addEventListener('deviceorientation', handleOrientation, true);

        return () => {
            if (hasAbsEvent) {
                (window as any).removeEventListener('deviceorientationabsolute', handleAbsolute, true);
            }
            window.removeEventListener('deviceorientation', handleOrientation, true);
        };
    }, [liveCompass, disableSensor, qiblaBearing]);

    const iconStyle: React.CSSProperties = {
        width: size ? `${size}px` : undefined,
        height: size ? `${size}px` : undefined,
        ...style,
    };

    if (!liveCompass) {
        return (
            <img
                src="/assets/3d_icons/icon_qibla.webp"
                alt=""
                aria-hidden="true"
                className={`${className} object-contain pointer-events-none select-none drop-shadow-[0_4px_8px_rgba(0,0,0,0.2)]`}
                style={iconStyle}
            />
        );
    }

    const iconTheme = getQiblaIconThemePalette(themeVariant, accentColor, accentLightColor, ringColor);
    const isGoldAligned = alignedColor.toLowerCase() === '#f59e0b';
    const arrowFill = isAligned ? alignedColor : iconTheme.arrowFill;
    const arrowHighlight = isAligned ? (isGoldAligned ? '#fef08a' : '#6ee7b7') : iconTheme.arrowHighlight;
    const ringBorder = isAligned ? alignedColor : iconTheme.ringBorder;

    return (
        <div
            className={`${className} relative flex items-center justify-center rounded-full pointer-events-none select-none transition-all duration-300`}
            style={{
                ...iconStyle,
                background: isAligned
                    ? isGoldAligned
                        ? 'radial-gradient(circle, rgba(245,158,11,0.32) 0%, rgba(245,158,11,0.10) 65%, transparent 100%)'
                        : 'radial-gradient(circle, rgba(16,185,129,0.32) 0%, rgba(16,185,129,0.10) 65%, transparent 100%)'
                    : `radial-gradient(circle, ${iconTheme.glow} 0%, transparent 72%)`,
                boxShadow: isAligned
                    ? `inset 0 0 0 1.5px ${ringBorder}, 0 0 14px ${alignedColor}80`
                    : `inset 0 0 0 1.25px ${ringBorder}`,
            }}
        >
            {/* Stationary upright 3D Kaaba in center */}
            <Kaaba3DIcon
                size={36}
                tone={isAligned && !isGoldAligned ? 'emerald' : 'realistic'}
                className="w-[62%] h-[62%] transition-all duration-300"
                style={{
                    filter: isAligned
                        ? isGoldAligned
                            ? `drop-shadow(0 0 6px ${alignedColor}) drop-shadow(0 3px 5px rgba(0,0,0,0.28)) sepia(0.45) saturate(2) brightness(1.12)`
                            : `drop-shadow(0 0 6px ${alignedColor}) drop-shadow(0 3px 5px rgba(0,0,0,0.25))`
                        : 'drop-shadow(0 3px 5px rgba(0,0,0,0.26))',
                }}
            />

            {/* Orbiting directional compass arrow (0° = straight ahead / top when facing Qibla) */}
            <div
                ref={arrowOrbitRef}
                className="absolute inset-0 will-change-transform"
                style={{ transform: `rotate(${(qiblaBearing ?? 0).toFixed(1)}deg)` }}
            >
                <svg
                    viewBox="0 0 64 64"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                    className="w-full h-full overflow-visible"
                >
                    <g
                        style={{
                            filter: isAligned
                                ? `drop-shadow(0 0 4px ${alignedColor}) drop-shadow(0 1px 2px rgba(0,0,0,0.35))`
                                : 'drop-shadow(0 1px 2px rgba(0,0,0,0.32))',
                        }}
                    >
                        {/* Pointed 3D compass arrow at top (12 o'clock) */}
                        <polygon
                            points="32,-2 38,10 32,7.2 26,10"
                            fill={arrowFill}
                            stroke={isAligned ? '#ffffff' : iconTheme.stroke}
                            strokeWidth="1.2"
                            strokeLinejoin="round"
                        />
                        {/* Lit right facet for subtle 3D depth */}
                        <polygon points="32,-1.2 37.2,9.2 32,6.8" fill={arrowHighlight} opacity="0.7" />
                    </g>
                </svg>
            </div>
        </div>
    );
};

export default QiblaIcon;


