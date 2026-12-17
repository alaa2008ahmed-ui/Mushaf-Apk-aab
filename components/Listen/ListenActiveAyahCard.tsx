import React, { useMemo } from 'react';
import { Language } from '../../utils/quran/listenQuranTranslations';
import {
    BASMALAH_TEXT,
    getAyahTextForSurah,
    isSajdahAyah,
    ISTIADHAH_TEXT,
} from '../../utils/quran/listenQuranUtils';
import type { ListenDisplayPhase } from '../../utils/quran/listenTimingService';

interface ListenActiveAyahCardProps {
    surahNumber: number;
    surahName?: string;
    ayahNumber: number;
    phase?: ListenDisplayPhase;
    language?: Language;
}

interface StarSpec {
    top: string;
    left: string;
    size: number;
    delay: string;
    duration: string;
    tone?: 'white' | 'blue' | 'gold';
    sparkle?: boolean;
}

const LIVING_SKY_STARS: StarSpec[] = [
    { top: '10%', left: '8%', size: 2, delay: '0s', duration: '3.2s', tone: 'white' },
    { top: '16%', left: '21%', size: 2.5, delay: '0.8s', duration: '4.1s', tone: 'blue', sparkle: true },
    { top: '12%', left: '38%', size: 1.5, delay: '1.7s', duration: '2.9s', tone: 'white' },
    { top: '9%', left: '56%', size: 2, delay: '0.4s', duration: '3.8s', tone: 'gold' },
    { top: '14%', left: '74%', size: 2.5, delay: '2.1s', duration: '4.4s', tone: 'white', sparkle: true },
    { top: '11%', left: '89%', size: 1.8, delay: '1.1s', duration: '3.4s', tone: 'blue' },
    { top: '28%', left: '13%', size: 1.6, delay: '2.4s', duration: '3.6s', tone: 'white' },
    { top: '32%', left: '84%', size: 2, delay: '0.6s', duration: '3.1s', tone: 'gold' },
    { top: '44%', left: '6%', size: 2.2, delay: '1.4s', duration: '4.2s', tone: 'blue', sparkle: true },
    { top: '52%', left: '92%', size: 2, delay: '2.8s', duration: '3.5s', tone: 'white' },
    { top: '68%', left: '10%', size: 1.8, delay: '0.9s', duration: '3.9s', tone: 'gold' },
    { top: '74%', left: '26%', size: 2.4, delay: '1.9s', duration: '4.5s', tone: 'white', sparkle: true },
    { top: '79%', left: '47%', size: 1.5, delay: '0.3s', duration: '3.0s', tone: 'blue' },
    { top: '76%', left: '69%', size: 2, delay: '2.5s', duration: '3.7s', tone: 'white' },
    { top: '83%', left: '86%', size: 2.2, delay: '1.2s', duration: '4.0s', tone: 'blue', sparkle: true },
    { top: '88%', left: '16%', size: 1.6, delay: '2.2s', duration: '3.3s', tone: 'white' },
    { top: '87%', left: '61%', size: 1.8, delay: '0.5s', duration: '4.3s', tone: 'gold' },
    { top: '24%', left: '63%', size: 1.4, delay: '1.5s', duration: '2.8s', tone: 'white' },
];

export const ListenActiveAyahCard: React.FC<ListenActiveAyahCardProps> = ({
    surahNumber,
    ayahNumber,
    phase = 'ayah',
}) => {
    const ayahText = useMemo(() => {
        if (phase === 'istiadhah') return ISTIADHAH_TEXT;
        if (phase === 'basmalah') return BASMALAH_TEXT;
        return getAyahTextForSurah(surahNumber, ayahNumber, true);
    }, [surahNumber, ayahNumber, phase]);

    const isSajdah = useMemo(
        () => phase === 'ayah' && isSajdahAyah(surahNumber, ayahNumber),
        [surahNumber, ayahNumber, phase]
    );

    if (!ayahText) return null;

    const sizeClass =
        ayahText.length > 260
            ? 'text-xl sm:text-2xl leading-[2.05]'
            : ayahText.length > 140
            ? 'text-2xl sm:text-3xl leading-[2.12]'
            : 'text-[1.875rem] sm:text-[2.125rem] leading-[2.2]';

    return (
        <section
            id="listen-active-ayah-card"
            aria-live="polite"
            className="listen-active-ayah-card w-full rounded-3xl px-5 py-6 sm:px-7 sm:py-7 flex-shrink-0"
        >
            {/* Living night sky nebula, drifting starfield & shooting stars */}
            <div className="listen-sky-nebula" aria-hidden="true" />
            <div className="listen-stars-layer listen-stars-layer--far" aria-hidden="true" />
            <div className="listen-stars-layer listen-stars-layer--near" aria-hidden="true" />
            <div className="listen-stars-twinkle-field" aria-hidden="true">
                {LIVING_SKY_STARS.map((star, idx) => (
                    <span
                        key={idx}
                        className={`listen-twinkle-star listen-twinkle-star--${star.tone || 'white'}${star.sparkle ? ' listen-twinkle-star--sparkle' : ''}`}
                        style={{
                            top: star.top,
                            left: star.left,
                            width: `${star.size}px`,
                            height: `${star.size}px`,
                            animationDelay: star.delay,
                            animationDuration: star.duration,
                        }}
                    />
                ))}
            </div>
            <div className="listen-shooting-star listen-shooting-star--1" aria-hidden="true" />
            <div className="listen-shooting-star listen-shooting-star--2" aria-hidden="true" />

            {/* Ambient radial pearl breath & subtle light sweep over starry night sky */}
            <div className="listen-active-ayah-aura" aria-hidden="true" />
            <div className="listen-active-ayah-sheen" aria-hidden="true" />

            <div className="relative z-10 flex flex-col items-center text-center">
                {/* Sculpted 3D Moving & Pulsing Amiri Ayah */}
                <div
                    key={`${surahNumber}-${phase}-${phase === 'ayah' ? ayahNumber : 0}`}
                    dir="rtl"
                    lang="ar"
                    className="listen-ayah-verse-reveal w-full px-1 sm:px-3 py-1"
                >
                    <p
                        className={`listen-ayah-amiri-text ${isSajdah ? 'listen-ayah-amiri-text--sajdah ' : ''}${sizeClass} text-center tracking-normal`}
                    >
                        {ayahText}
                    </p>
                </div>
            </div>
        </section>
    );
};

export default ListenActiveAyahCard;
