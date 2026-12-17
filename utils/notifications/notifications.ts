import { LocalNotifications } from '@capacitor/local-notifications';
import { Capacitor } from '@capacitor/core';
import moment from 'moment-hijri';
import { BASE_ADHKAR_MORNING, BASE_ADHKAR_EVENING } from '../../data/adhkarAndDuas/adkarSabahMasaaData';
import { ALL_DUAA } from '../../data/adhkarAndDuas/adiaData';
import { ADIA_EN_MAP } from '../../data/adhkarAndDuas/adiaTranslationsEn';
import { PhoneNotificationSettings } from '../../hooks/useNotificationSettings';
import { syncDailyWirdNotifications, ensureWirdNotificationChannel, isWirdNotificationId } from '../../services/dailyWirdNotificationService';
import { updateNativeAlertsGroupSummary, ensureNativeCustomNotificationChannel } from './silentMode';
import { getActiveNotificationTone, getActiveNotificationSoundPath } from '../prayerAndWorship/prayerTimesUtils';
import { ensureNotificationPermission } from './permissionHelper';
import { getEffectiveNotificationLanguage } from './appNotificationSettings';
import { buildSmartPersonalizedNotifications } from '../../services/smartEngine/smartEngineService';

// Android status bar notification icon: Holy Quran on Rehal (Stand)
export const NOTIFICATION_STATUS_BAR_ICON = 'ic_stat_name';

const ALL_ATHKAR = [...BASE_ADHKAR_MORNING, ...BASE_ADHKAR_EVENING];

const ALL_ATHKAR_EN = [
  "Glory be to Allah and all praise is His, according to the number of His creation and the weight of His Throne.",
  "None has the right to be worshipped except Allah alone, without partner; to Him belongs the dominion and all praise.",
  "O Allah, by You we enter the morning and by You we enter the evening, by You we live and by You we die, and to You is the return.",
  "I seek refuge in the perfect words of Allah from the evil of what He has created.",
  "O Ever-Living, O Sustainer, in Your mercy I seek relief; rectify for me all of my affairs and do not leave me to myself even for a blink of an eye.",
  "O Allah, I ask You for pardon and well-being in my religion, my worldly life, my family, and my wealth.",
  "Sufficient for me is Allah; there is no deity except Him. Upon Him I rely, and He is the Lord of the Great Throne.",
  "O Allah, I seek refuge in You from anxiety and grief, weakness and laziness, miserliness and cowardice.",
  "O Allah, grant health to my body, grant health to my hearing, and grant health to my sight. None has the right to be worshipped except You.",
  "I am pleased with Allah as my Lord, with Islam as my religion, and with Muhammad (peace and blessings be upon him) as my Prophet.",
  "Glory be to Allah, all praise is due to Allah, there is no god but Allah, and Allah is the Greatest.",
  "There is no power and no strength except with Allah, the Most High, the Most Great."
];

const TASBEEH_REMINDERS_AR = [
  "سبحان الله وبحمده، عدد خلقه ورضا نفسه وزنة عرشه ومداد كلماته.",
  "سبحان الله، والحمد لله، ولا إله إلا الله، والله أكبر، ولا حول ولا قوة إلا بالله.",
  "سبحان الله وبحمده، سبحان الله العظيم.",
  "لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير.",
  "أستغفر الله العظيم وأتوب إليه، لا إله إلا هو الحي القيوم.",
  "اللهم صلِّ وسلِّم وبارك على نبينا محمد وعلى آله وصحبه أجمعين."
];

const TASBEEH_REMINDERS_EN = [
  "Glory is to Allah and praise is to Him, by the multitude of His creation and by His pleasure.",
  "Glory be to Allah, all praise is due to Allah, there is no god but Allah, and Allah is the Greatest.",
  "Glory be to Allah and His is the praise, Glory be to Allah the Tremendous.",
  "None has the right to be worshipped except Allah alone, without partner; to Him belongs all praise and dominion.",
  "I seek forgiveness of Allah the Almighty and repent unto Him.",
  "O Allah, send peace, blessings, and grace upon our Prophet Muhammad and his family."
];

const getRandomAthkar = () => {
    const randomIndex = Math.floor(Math.random() * ALL_ATHKAR.length);
    return ALL_ATHKAR[randomIndex];
};

const getRandomAthkarEn = () => {
    const randomIndex = Math.floor(Math.random() * ALL_ATHKAR_EN.length);
    return ALL_ATHKAR_EN[randomIndex];
};

const getRandomDuaa = () => {
    const randomIndex = Math.floor(Math.random() * ALL_DUAA.length);
    return ALL_DUAA[randomIndex];
};

const getRandomDuaaEn = () => {
    const randomDua = getRandomDuaa();
    const enTrans = ADIA_EN_MAP[randomDua.id];
    return enTrans?.text || randomDua.textEn || randomDua.text;
};

export const setupNotifications = async (settings?: PhoneNotificationSettings, langOverride?: 'ar' | 'en') => {
  if (!Capacitor.isNativePlatform()) {
    console.log('Local notifications are not supported on the web platform.');
    return;
  }

  // Strictly use locked notification language (if set) or app language, never phone locale
  const lang = getEffectiveNotificationLanguage(langOverride);
  const isEn = lang === 'en';

  try {
    // Only check/request permissions cleanly (never prompts during splash or language screen)
    const hasPermission = await ensureNotificationPermission(false);
    if (!hasPermission) {
      console.log('Notification permission not granted or waiting for main app');
      return;
    }

    // Default settings if not provided
    const defaultSettings: PhoneNotificationSettings = {
        sabah: { enabled: true, time: '07:00' },
        masaa: { enabled: true, time: '16:30' },
        dua: { enabled: true, time: '14:00' },
        tasbeehMorning: { enabled: true, time: '10:30' },
        tasbeehEvening: { enabled: true, time: '20:00' },
        kahf: { enabled: true, time: '09:00' },
        randomAthkar: { enabled: false, frequency: 5, startTime: '08:00', endTime: '22:00' },
    };
    
    let activeSettings: PhoneNotificationSettings = defaultSettings;
    
    if (settings) {
        activeSettings = settings;
    } else {
        const saved = localStorage.getItem('phone-notification-storage');
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                if (parsed.state && parsed.state.phoneSettings) {
                    activeSettings = parsed.state.phoneSettings;
                    if ((parsed.version ?? 0) < 1 && activeSettings.tasbeehMorning?.time === '10:00') {
                        activeSettings = {
                            ...activeSettings,
                            tasbeehMorning: { ...activeSettings.tasbeehMorning, time: '10:30' },
                        };
                    }
                }
            } catch(e) {
                console.error('Error parsing notification settings', e);
            }
        }
    }

    // Clear ONLY existing athkar/dua notifications (IDs < 1000 or >= 9000, excluding Daily Wird IDs 9300..9399)
    // CRITICAL: NEVER cancel prayer notifications (IDs 1000..8999) or Daily Wird notifications!
    // AND CRITICAL: NEVER cancel notifications that are currently delivered and visible in the notification drawer!
    const pending = await LocalNotifications.getPending();
    const delivered = await LocalNotifications.getDeliveredNotifications();
    const deliveredIds = new Set((delivered?.notifications || []).map(n => n.id));

    const athkarPending = (pending?.notifications || []).filter(
        n => (n.id < 1000 || n.id >= 9000) && 
             !isWirdNotificationId(n.id) && 
             !deliveredIds.has(n.id)
    );
    if (athkarPending.length > 0) {
        await LocalNotifications.cancel({ notifications: athkarPending });
    }

    const notificationsToSchedule: any[] = [];
    const activeTone = getActiveNotificationTone();
    const isSoundMuted = activeTone.id === 'none' || activeTone.data === 'none';
    const isPhoneRingtone = !isSoundMuted && (
        activeTone.id === 'phone_ringtone' ||
        activeTone.data?.startsWith('content://') ||
        activeTone.data?.startsWith('file://')
    );
    const notifSoundPath = getActiveNotificationSoundPath();
    const cleanToneId = (activeTone.id || 'chime').replace(/[^a-zA-Z0-9_]/g, '');
    let athkarChannelId = isSoundMuted ? 'athkar_channel_v5_silent' : `athkar_channel_v4_${cleanToneId}`;
    let soundFileNameForCapacitor: string | undefined = isSoundMuted
        ? undefined
        : (activeTone.fileName || (cleanToneId.startsWith('notif_') ? `${cleanToneId}.wav` : `${cleanToneId}.mp3`));

    if (isPhoneRingtone && activeTone.data) {
        athkarChannelId = await ensureNativeCustomNotificationChannel(activeTone.data, activeTone.name);
        soundFileNameForCapacitor = undefined;
    }

    // Helper to parse time string HH:mm
    const parseTime = (timeStr: string) => {
        const parts = timeStr.split(':').map(Number);
        return { hour: parts[0] || 0, minute: parts[1] || 0 };
    };

    // Ensure Android notification channels exist with high importance and respective sounds
    try {
      // Register all short notification tone channels so Android plays the exact selected audio
      const shortTonesList = [
        { id: 'chime', name: isEn ? 'Reminders (Chime)' : 'أذكار وتنبيهات (رنين هادئ)', sound: 'chime.mp3' },
        { id: 'notif_bell', name: isEn ? 'Reminders (Bell)' : 'أذكار وتنبيهات (جرس لطيف)', sound: 'notif_bell.wav' },
        { id: 'notif_crystal', name: isEn ? 'Reminders (Crystal)' : 'أذكار وتنبيهات (بلورات نقية)', sound: 'notif_crystal.wav' },
        { id: 'notif_droplet', name: isEn ? 'Reminders (Droplet)' : 'أذكار وتنبيهات (قطرة ماء)', sound: 'notif_droplet.wav' },
        { id: 'notif_harpeggio', name: isEn ? 'Reminders (Harpeggio)' : 'أذكار وتنبيهات (وتر هادئ)', sound: 'notif_harpeggio.wav' },
        { id: 'notif_subtle', name: isEn ? 'Reminders (Subtle)' : 'أذكار وتنبيهات (تنبيه خفيف)', sound: 'notif_subtle.wav' },
        { id: 'notif_marimba', name: isEn ? 'Reminders (Marimba)' : 'أذكار وتنبيهات (نغمة خشبية)', sound: 'notif_marimba.wav' },
      ];

      for (const t of shortTonesList) {
        try {
          await LocalNotifications.createChannel({
            id: `athkar_channel_v4_${t.id}`,
            name: t.name,
            description: isEn ? 'Reminders and adhkar notification' : 'قناة تنبيهات أذكار الصباح والمساء والسنن والأدعية',
            importance: 5,
            sound: t.sound,
            vibration: true,
            visibility: 1
          });
        } catch (e) {}
      }

      // Silent channel for muted reminders (with vibration enabled)
      try {
        await LocalNotifications.deleteChannel({ id: 'athkar_channel_v4_silent' });
      } catch (e) {}
      try {
        await LocalNotifications.createChannel({
          id: 'athkar_channel_v5_silent',
          name: isEn ? 'Reminders (Silent)' : 'أذكار وتنبيهات (بدون صوت)',
          description: isEn ? 'Reminders without sound' : 'قناة تنبيهات الأذكار بدون صوت مع اهتزاز',
          importance: 5,
          vibration: true,
          visibility: 1
        });
      } catch (e) {}

      await LocalNotifications.createChannel({
        id: 'islamic_eid_channel',
        name: isEn ? 'Eid Takbeers & Celebrations' : 'تكبيرات وأعياد المسلمين',
        description: isEn ? 'Eid Al-Fitr and Eid Al-Adha Takbeer alerts' : 'قناة تنبيهات عيدي الفطر والأضحى المبارك بصوت تكبيرات العيد',
        importance: 5,
        sound: 'takbeer1.mp3',
        vibration: true,
        visibility: 1
      });

      await LocalNotifications.createChannel({
        id: 'islamic_mawlid_channel',
        name: isEn ? "The Prophet's Birthday (Mawlid)" : 'المولد النبوي الشريف',
        description: isEn ? "Prophet Muhammad's Birthday remembrance" : 'قناة تنبيهات ذكرى المولد النبوي الشريف بنغمة الصلاة على النبي ﷺ',
        importance: 5,
        sound: 'salah.mp3',
        vibration: true,
        visibility: 1
      });

      await LocalNotifications.createChannel({
        id: 'islamic_newyear_channel',
        name: isEn ? 'Islamic Hijri New Year' : 'رأس السنة الهجرية',
        description: isEn ? 'Hijri New Year arrival alert' : 'قناة تنبيهات حلول العام الهجري الجديد',
        importance: 5,
        sound: 'takbeer1.mp3',
        vibration: true,
        visibility: 1
      });

      await LocalNotifications.createChannel({
        id: 'islamic_ramadan_channel',
        name: isEn ? 'Blessed Ramadan Occasions' : 'مناسبات شهر رمضان المبارك',
        description: isEn ? 'Ramadan and Last Ten Days celebrations' : 'قناة تنبيهات تهنئة حلول شهر رمضان والعشر الأواخر من رمضان',
        importance: 5,
        sound: 'takbeer1.mp3',
        vibration: true,
        visibility: 1
      });
    } catch (e) {}

    // 1. Regular Notifications
    const regularConfigs = [
        { 
            key: 'sabah', 
            title: isEn ? 'Morning Adhkar' : 'أذكار الصباح', 
            page: 'sabah-masaa', 
            id: 1 
        },
        { 
            key: 'masaa', 
            title: isEn ? 'Evening Adhkar' : 'أذكار المساء', 
            page: 'sabah-masaa', 
            id: 2 
        },
        { 
            key: 'dua', 
            title: isEn ? 'Supplication Time' : 'وقت الدعاء', 
            page: 'adia', 
            id: 3 
        },
        { 
            key: 'tasbeehMorning', 
            title: isEn ? 'Virtue of Tasbeeh' : 'فضل التسبيح', 
            page: 'tasbeeh', 
            id: 4 
        },
        { 
            key: 'tasbeehEvening', 
            title: isEn ? 'Tasbeeh Remembrance' : 'وقت التسبيح', 
            page: 'tasbeeh', 
            id: 5 
        },
    ];

    regularConfigs.forEach(conf => {
        const setting = activeSettings[conf.key as keyof PhoneNotificationSettings] as { enabled: boolean; time: string };
        if (setting && setting.enabled) {
            const { hour, minute } = parseTime(setting.time);
            
            let notifBody = '';
            if (conf.key === 'dua') {
                notifBody = isEn ? getRandomDuaaEn() : getRandomDuaa().text;
            } else if (conf.key === 'tasbeehMorning' || conf.key === 'tasbeehEvening') {
                notifBody = isEn 
                    ? TASBEEH_REMINDERS_EN[Math.floor(Math.random() * TASBEEH_REMINDERS_EN.length)]
                    : TASBEEH_REMINDERS_AR[Math.floor(Math.random() * TASBEEH_REMINDERS_AR.length)];
            } else {
                notifBody = isEn ? getRandomAthkarEn() : getRandomAthkar().text;
            }

            // Primary daily recurring schedule
            notificationsToSchedule.push({
                title: conf.title,
                body: notifBody,
                id: conf.id,
                schedule: { on: { hour, minute }, allowWhileIdle: true, repeats: true },
                channelId: athkarChannelId,
                sound: soundFileNameForCapacitor,
                extra: { page: conf.page, playSound: !isSoundMuted, soundFile: soundFileNameForCapacitor, soundPath: notifSoundPath },
                smallIcon: NOTIFICATION_STATUS_BAR_ICON,
                iconColor: '#2E7D5E',
            });
        }
    });

    // 2. Surah Kahf (Weekly on Friday)
    if (activeSettings.kahf && activeSettings.kahf.enabled) {
      const { hour, minute } = parseTime(activeSettings.kahf.time);
      notificationsToSchedule.push({
        title: isEn ? 'Surah Al-Kahf' : 'سورة الكهف',
        body: isEn 
          ? 'The Prophet ﷺ said: "Whoever reads Surah Al-Kahf on Friday, light will shine for him between the two Fridays."'
          : 'قال رسول الله ﷺ: "من قرأ سورة الكهف في يوم الجمعة أضاء له من النور ما بين الجمعتين".',
        id: 6,
        schedule: { on: { weekday: 6, hour, minute }, allowWhileIdle: true, repeats: true }, // Friday is 6
        channelId: athkarChannelId,
        sound: soundFileNameForCapacitor,
        extra: { page: 'quran', params: { surah: 18 }, playSound: !isSoundMuted, soundFile: soundFileNameForCapacitor, soundPath: notifSoundPath },
        smallIcon: 'ic_stat_name',
      });
    }

    // 3. Random Athkar
    if (activeSettings.randomAthkar && activeSettings.randomAthkar.enabled) {
        const { frequency, startTime, endTime } = activeSettings.randomAthkar;
        const start = parseTime(startTime);
        const end = parseTime(endTime);
        
        const startTotalMinutes = start.hour * 60 + start.minute;
        const endTotalMinutes = end.hour * 60 + end.minute;
        const duration = endTotalMinutes - startTotalMinutes;

        if (duration > 0) {
            for (let day = 0; day < 2; day++) {
                for (let i = 0; i < frequency; i++) {
                    const randomOffset = Math.floor(Math.random() * duration);
                    const totalMinutes = startTotalMinutes + randomOffset;
                    const hour = Math.floor(totalMinutes / 60);
                    const minute = totalMinutes % 60;

                    const scheduleDate = new Date();
                    scheduleDate.setDate(scheduleDate.getDate() + day);
                    scheduleDate.setHours(hour, minute, 0, 0);

                    if (scheduleDate > new Date()) {
                        notificationsToSchedule.push({
                            title: isEn ? 'Remembrance of Allah' : 'ذكر الله',
                            body: isEn ? getRandomAthkarEn() : getRandomAthkar().text,
                            id: 100 + day * 50 + i, // Offset IDs to avoid collision
                            schedule: { at: scheduleDate, allowWhileIdle: true },
                            channelId: athkarChannelId,
                            sound: soundFileNameForCapacitor,
                            extra: { page: 'sabah-masaa', playSound: !isSoundMuted, soundFile: soundFileNameForCapacitor, soundPath: notifSoundPath },
                            smallIcon: 'ic_stat_name',
                        });
                    }
                }
            }
        }
    }

    // Helper to calculate the next annual occurrence of a Hijri date (month is 1-indexed: 1 = Muharram, 12 = Dhu al-Hijjah)
    const getNextHijriDate = (month1Indexed: number, day: number, hour: number = 8, minute: number = 0) => {
      const now = moment();
      const currentYear = now.iYear();
      let target = moment(`${currentYear}/${month1Indexed}/${day} ${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}:00`, 'iYYYY/iM/iD HH:mm:ss');
      if (target.isSameOrBefore(now)) {
        target = moment(`${currentYear + 1}/${month1Indexed}/${day} ${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}:00`, 'iYYYY/iM/iD HH:mm:ss');
      }
      return target.toDate();
    };

    // 1. رأس السنة الهجرية الجديدة (1 محرم) بنغمة مباركة
    try {
      const newYearDate = getNextHijriDate(1, 1, 8, 0);
      notificationsToSchedule.push({
        title: isEn ? 'Blessed New Hijri Year' : 'عام هجري جديد مبارك',
        body: isEn 
          ? 'Happy Islamic New Year! May Allah make it a year of goodness, blessings, peace, and prosperity.'
          : 'كل عام وأنتم بخير بمناسبة حلول العام الهجري الجديد، نسأل الله أن يجعله عام خير وبركة وتوفيق وسلام.',
        id: 54,
        schedule: { at: newYearDate, allowWhileIdle: true },
        channelId: 'islamic_newyear_channel',
        sound: 'takbeer1.mp3',
        extra: { page: 'home', playSound: true, soundFile: '/assets/audio/takbeer1.mp3', occasionId: 54 },
        smallIcon: 'ic_stat_name',
      });
    } catch (e) {}

    // 2. المولد النبوي الشريف (12 ربيع الأول) بنغمة الصلاة على النبي ﷺ
    try {
      const mawlidDate = getNextHijriDate(3, 12, 8, 0);
      notificationsToSchedule.push({
        title: isEn ? "The Prophet's Birthday ﷺ" : 'مولد الهدى ﷺ',
        body: isEn 
          ? 'Send peace and blessings upon our beloved Prophet Muhammad ﷺ.'
          : 'نبارك لكم ذكرى مولد الحبيب المصطفى محمد ﷺ، صلّوا عليه وسلّموا تسليماً.',
        id: 51,
        schedule: { at: mawlidDate, allowWhileIdle: true },
        channelId: 'islamic_mawlid_channel',
        sound: 'salah.mp3',
        extra: { page: 'home', playSound: true, soundFile: '/assets/audio/salah.mp3', occasionId: 51 },
        smallIcon: 'ic_stat_name',
      });
    } catch (e) {}

    // 3. عيد الفطر المبارك (1 شوال) بتكبيرات العيد المبارك
    try {
      const eidFitrDate = getNextHijriDate(10, 1, 6, 30);
      notificationsToSchedule.push({
        title: isEn ? 'Blessed Eid Al-Fitr' : 'عيد فطر مبارك تقبل الله طاعتكم',
        body: isEn 
          ? 'Allahu Akbar, Allahu Akbar, La ilaha illa Allah.. May Allah accept our good deeds and yours. Eid Mubarak!'
          : 'الله أكبر الله أكبر لا إله إلا الله، الله أكبر الله أكبر ولله الحمد.. تقبل الله منا ومنكم صالح الأعمال وكل عام وأنتم بخير.',
        id: 52,
        schedule: { at: eidFitrDate, allowWhileIdle: true },
        channelId: 'islamic_eid_channel',
        sound: 'takbeer1.mp3',
        extra: { page: 'home', playSound: true, soundFile: '/assets/audio/takbeer1.mp3', occasionId: 52 },
        smallIcon: 'ic_stat_name',
      });
    } catch (e) {}

    // 4. عيد الأضحى المبارك (10 ذو الحجة) بتكبيرات الحج والعيد
    try {
      const eidAdhaDate = getNextHijriDate(12, 10, 6, 30);
      notificationsToSchedule.push({
        title: isEn ? 'Blessed Eid Al-Adha' : 'عيد أضحى مبارك وكل عام وأنتم بخير',
        body: isEn 
          ? 'Labbayk Allahumma Labbayk.. May Allah accept your worship and fill your days with peace, joy, and blessings.'
          : 'لبيك اللهم لبيك، لبيك لا شريك لك لبيك.. نسأل الله أن يتقبل منكم صالح الأعمال ويجعل أيامكم كلها أعياداً وبركة وفرحاً.',
        id: 53,
        schedule: { at: eidAdhaDate, allowWhileIdle: true },
        channelId: 'islamic_eid_channel',
        sound: 'takbeer1.mp3',
        extra: { page: 'home', playSound: true, soundFile: '/assets/audio/takbeer1.mp3', occasionId: 53 },
        smallIcon: 'ic_stat_name',
      });
    } catch (e) {}

    // 5. تهنئة حلول شهر رمضان المبارك (1 رمضان) - إشعار سنوي للهاتف بدون أيقونات
    try {
      const ramadanDate = getNextHijriDate(9, 1, 8, 0); // 1 رمضان الساعة 08:00 صباحاً
      notificationsToSchedule.push({
        title: isEn ? 'Welcome Blessed Month of Ramadan' : 'أهلاً شهر رمضان المبارك',
        body: isEn 
          ? 'Ramadan Mubarak! May Allah accept our fasting and prayers in this month of Qur\'an, mercy, and forgiveness.'
          : 'مبارك عليكم شهر رمضان المعظم، شهر القرآن والرحمة والمغفرة والعتق من النار. تقبل الله منا ومنكم الصيام والقيام، وكل عام وأنتم بخير.',
        id: 55,
        schedule: { at: ramadanDate, allowWhileIdle: true },
        channelId: 'islamic_ramadan_channel',
        sound: 'takbeer1.mp3',
        extra: { page: 'home', playSound: true, soundFile: '/assets/audio/takbeer1.mp3', occasionId: 55 },
        smallIcon: 'ic_stat_name',
      });
    } catch (e) {}

    // 6. تنبيه العشر الأواخر من رمضان (20 رمضان) - إشعار سنوي للهاتف بدون أيقونات
    try {
      const lastTenDate = getNextHijriDate(9, 20, 8, 0); // 20 رمضان الساعة 08:00 صباحاً
      notificationsToSchedule.push({
        title: isEn ? 'The Last Ten Nights of Ramadan' : 'العشر الأواخر من رمضان',
        body: isEn 
          ? 'The last ten nights have begun, containing Laylat Al-Qadr! Strive in prayer, Qur\'an, and supplication: "O Allah, You are forgiving and love forgiveness, so forgive me."'
          : 'بدأت العشر الأواخر وفيها ليلة القدر خير من ألف شهر! شمروا واجتهدوا في القيام والقرآن والدعاء: "اللهم إنك عفو تحب العفو فاعف عني".',
        id: 56,
        schedule: { at: lastTenDate, allowWhileIdle: true },
        channelId: 'islamic_ramadan_channel',
        sound: 'takbeer1.mp3',
        extra: { page: 'home', playSound: true, soundFile: '/assets/audio/takbeer1.mp3', occasionId: 56 },
        smallIcon: 'ic_stat_name',
      });
    } catch (e) {}

    // 7. الاستعداد لرمضان المبارك (ليلة رمضان للورد القرآني)
    try {
      const currentHijriYear = moment().iYear();
      const currentHijriMonth = moment().iMonth();
      let targetYear = currentHijriYear;
      if (currentHijriMonth >= 8) targetYear += 1;
      let ramadan1 = moment(`${targetYear}/9/1`, 'iYYYY/iM/iD');
      let dayBeforeRamadan = ramadan1.clone().subtract(1, 'days');
      dayBeforeRamadan.hour(10).minute(0).second(0).millisecond(0);
      if (dayBeforeRamadan.isBefore(moment())) {
        targetYear += 1;
        ramadan1 = moment(`${targetYear}/9/1`, 'iYYYY/iM/iD');
        dayBeforeRamadan = ramadan1.clone().subtract(1, 'days');
        dayBeforeRamadan.hour(10).minute(0).second(0).millisecond(0);
      }
      notificationsToSchedule.push({
        title: isEn ? 'Prepare for Ramadan!' : 'استعد لرمضان!',
        body: isEn 
          ? 'Tomorrow is the first day of Ramadan. Prepare your daily Qur\'an portion now.'
          : 'غداً أول أيام شهر رمضان المبارك. قم بتجهيز الورد الشهري الخاص بك الآن.',
        id: 50,
        schedule: { at: dayBeforeRamadan.toDate(), allowWhileIdle: true },
        channelId: athkarChannelId,
        sound: soundFileNameForCapacitor,
        extra: { page: 'daily-wird', playSound: !isSoundMuted, soundFile: soundFileNameForCapacitor, soundPath: notifSoundPath },
        smallIcon: 'ic_stat_name',
      });
    } catch (e) {}

    // 8. Smart Engine Personalized Interest Notifications (IDs 9501..9502)
    try {
      const smartSpecs = buildSmartPersonalizedNotifications(isEn);
      smartSpecs.forEach((spec) => {
        notificationsToSchedule.push({
          title: isEn ? spec.titleEn : spec.titleAr,
          body: isEn ? spec.bodyEn : spec.bodyAr,
          id: spec.id,
          schedule: { on: { hour: spec.hour, minute: spec.minute }, allowWhileIdle: true, repeats: true },
          channelId: athkarChannelId,
          sound: soundFileNameForCapacitor,
          extra: {
            page: spec.page,
            params: spec.params,
            type: 'smart-interest',
            domain: spec.domain,
            playSound: !isSoundMuted,
            soundFile: soundFileNameForCapacitor,
            soundPath: notifSoundPath,
          },
          smallIcon: 'ic_stat_name',
        });
      });
    } catch (e) {}

    if (notificationsToSchedule.length > 0) {
      const cleanAthkarNotifs = notificationsToSchedule.map((n: any) => {
        let finalId = n.id;
        while (deliveredIds.has(finalId)) {
          finalId += 500;
        }
        const { group, groupSummary, ...rest } = n;
        return {
          ...rest,
          id: finalId,
          group: 'com.AhmedLaila.Quran.GENERAL_ALERTS_CARD',
          groupSummary: false,
          smallIcon: 'ic_stat_name',
          iconColor: '#2E7D5E',
          ongoing: false,
          autoCancel: true,
        };
      });
      await LocalNotifications.schedule({ notifications: cleanAthkarNotifs });
      await updateNativeAlertsGroupSummary();
    }

    // Synchronize Daily Wird reminders if active with app language
    try {
      await ensureWirdNotificationChannel(lang);
      await syncDailyWirdNotifications(lang);
      await updateNativeAlertsGroupSummary();
    } catch (e) {
      console.warn('Error in syncDailyWirdNotifications from setupNotifications:', e);
    }
  } catch (error) {
    console.error('Error scheduling notifications:', error);
  }
};

