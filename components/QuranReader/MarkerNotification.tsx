import React, { FC } from 'react';
import { resolveQuranModalPalette } from './modalThemeUtils';

const MarkerNotification: FC<{isVisible: boolean, type: string, text: string, currentTheme?: any}> = ({isVisible, type, text, currentTheme}) => {
    if (!isVisible) return null;
    const getIcon = () => {
        switch(type) {
            case 'juz': return 'fa-book-open';
            case 'quarter': return 'fa-star';
            case 'sajda': return 'fa-mosque';
            case 'surah': return 'fa-scroll';
            default: return 'fa-info-circle';
        }
    };

    const p = resolveQuranModalPalette(currentTheme);
    const bg = p.modalBg;
    const color = p.modalText;
    const iconBg = p.isDeepBlack ? '#ffffff' : p.selectedBg;
    const iconColor = p.isDeepBlack ? '#000000' : p.selectedText;

    return (
        <div 
            className={`marker-notification app-3d-toast toast-element ${isVisible ? 'show' : ''}`}
            style={{ fontFamily: currentTheme?.font, backgroundColor: bg, color }}
        >
            <div
                className="marker-icon"
                style={{ backgroundColor: iconBg, color: iconColor }}
            >
                <i className={`fa-solid ${getIcon()}`}></i>
            </div>
            <div className="marker-text">{text}</div>
        </div>
    );
};

export default MarkerNotification;
