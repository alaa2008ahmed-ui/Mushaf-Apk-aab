import React from 'react';
import MainMenu from '../pages/MainMenu';
import AthkarAlSalah from '../pages/AthkarAlSalah';
import HijriCalendar from '../pages/HijriCalendar';
import ListenQuran from '../pages/ListenQuran';
import Tasbeeh from '../pages/Tasbeeh';
import HajjUmrah from '../pages/HajjUmrah';
import HisnAlmuslim from '../pages/HisnAlmuslim';
import PrayerTimes from '../pages/PrayerTimes';
import Qibla from '../pages/Qibla';
import AdkarSabahMasaa from '../pages/AdkarSabahMasaa';
import Adia from '../pages/Adia';
import Nawawi from '../pages/Nawawi';
import QuranReader from '../pages/QuranReader';
import Calculators from '../pages/Calculators';
import VoiceControlPage from '../pages/VoiceControlPage';
import MonthlyPrayerTimes from '../pages/MonthlyPrayerTimes';
import PrayerCalculationSettings from '../pages/PrayerCalculationSettings';
import DailyWird from '../pages/DailyWird';
import Memorization from '../pages/Memorization';
import MemorizationSession from '../pages/MemorizationSession';
import GlobalSearch from '../pages/GlobalSearch';
import AsmaulHusna from '../pages/AsmaulHusna';
import HabitTracker from '../pages/HabitTracker';
import OthersPage from '../pages/OthersPage';
import IslamicSitesPage from '../pages/IslamicSitesPage';
import PropheticSeerahPage from '../pages/PropheticSeerahPage';
import TenPromisedPage from '../pages/TenPromisedPage';
import DivineMiracles from '../pages/DivineMiracles';

interface AppRouterProps {
    page: string;
    onBack: () => void;
    onNavigate: (pageId: string, params?: any) => void;
    navParams?: any;
}

const AppRouter: React.FC<AppRouterProps> = ({ page, onBack, onNavigate, navParams }) => {
    switch(page) {
      case 'quran':
        return <QuranReader key="quran-portrait" page={page} onBack={onBack} onNavigate={onNavigate} initialLandscape={false} initialSurah={navParams?.surah ?? navParams?.initialSurah} initialAyah={navParams?.ayah ?? navParams?.initialAyah} initialPage={navParams?.page ?? navParams?.initialPage} isWirdMode={navParams?.isWird ?? navParams?.isWirdMode} isMemorizationMode={navParams?.isMemorization ?? navParams?.isMemorizationMode} memorizationSettings={navParams?.memorizationSettings} navParams={navParams} />;
      case 'quran-landscape':
        return <QuranReader key="quran-landscape" page={page} onBack={onBack} onNavigate={onNavigate} initialLandscape={true} initialSurah={navParams?.surah ?? navParams?.initialSurah} initialAyah={navParams?.ayah ?? navParams?.initialAyah} initialPage={navParams?.page ?? navParams?.initialPage} isWirdMode={navParams?.isWird ?? navParams?.isWirdMode} isMemorizationMode={navParams?.isMemorization ?? navParams?.isMemorizationMode} memorizationSettings={navParams?.memorizationSettings} navParams={navParams} />;
      case 'salah-adhkar':
      case 'athkar-salah':
      case 'athkar_salah':
        return <AthkarAlSalah onBack={onBack} onNavigate={onNavigate} navParams={navParams} />;
      case 'calendar':
        return <HijriCalendar onBack={onBack} onNavigate={onNavigate} />;
      case 'listen':
        return <ListenQuran onBack={onBack} onNavigate={onNavigate} />;
      case 'tasbeeh':
      case 'misbaha':
      case 'sebha':
        return <Tasbeeh onBack={onBack} onNavigate={onNavigate} />;
      case 'hajj-umrah':
        return <HajjUmrah onBack={onBack} onNavigate={onNavigate} navParams={navParams} />;
      case 'hisn-muslim':
        return <HisnAlmuslim onBack={onBack} onNavigate={onNavigate} navParams={navParams} />;
      case 'prayer-times':
        return <PrayerTimes onBack={onBack} onNavigate={onNavigate} />;
      case 'monthly-prayer-times':
        return <MonthlyPrayerTimes onBack={onBack} onNavigate={onNavigate} />;
      case 'prayer-calculation-settings':
      case 'prayer-calculation':
      case 'calculation-settings':
        return <PrayerCalculationSettings onBack={onBack} onNavigate={onNavigate} />;
      case 'qibla':
        return <Qibla onBack={onBack} onNavigate={onNavigate} />;
      case 'sabah-masaa':
      case 'adhkar':
      case 'athkar-sabah-massa':
        return <AdkarSabahMasaa onBack={onBack} onNavigate={onNavigate} navParams={navParams} />;
      case 'adia':
        return <Adia onBack={onBack} onNavigate={onNavigate} navParams={navParams} />;
      case 'nawawi':
      case 'hadith':
        return <Nawawi onBack={onBack} onNavigate={onNavigate} navParams={navParams} />;
      case 'calculators':
        return <Calculators onBack={onBack} onNavigate={onNavigate} />;
      case 'voice-control':
        return <VoiceControlPage onBack={onBack} onNavigate={onNavigate} />;
      case 'daily-wird':
        return <DailyWird onBack={onBack} onNavigate={onNavigate} />;
      case 'memorization':
        return <Memorization onBack={onBack} onNavigate={onNavigate} />;
      case 'memorization-session':
      case 'memorization-studio':
        return <MemorizationSession onBack={onBack} onNavigate={onNavigate} params={navParams} />;
      case 'search':
      case 'global-search':
      case 'quran-search':
        return <GlobalSearch onBack={onBack} onNavigate={onNavigate} navParams={navParams} />;
      case 'asmaul-husna':
      case 'asma-allah':
      case 'asmaa-allah':
        return <AsmaulHusna onBack={onBack} onNavigate={onNavigate} navParams={navParams} />;
      case 'habit-tracker':
        return <HabitTracker onBack={onBack} onNavigate={onNavigate} />;
      case 'others':
      case 'roqya':
      case 'ruqyah':
        return <OthersPage onBack={onBack} onNavigate={onNavigate} navParams={navParams} />;
      case 'islamic-sites':
        return <IslamicSitesPage onBack={onBack} onNavigate={onNavigate} />;
      case 'prophetic-seerah':
      case 'seerah':
        return <PropheticSeerahPage onBack={onBack} onNavigate={onNavigate} navParams={navParams} />;
      case 'ten-promised':
        return <TenPromisedPage onBack={onBack} onNavigate={onNavigate} navParams={navParams} />;
      case 'divine-miracles':
      case 'miracles':
      case 'divine_miracles':
        return <DivineMiracles onBack={onBack} onNavigate={onNavigate} navParams={navParams} />;
      case 'home':
      default:
        return <MainMenu onNavigate={onNavigate} navParams={navParams} />;
    }
};

export default AppRouter;
