import { LightingPreset } from '../masjidHaram/masjidHaram3DScene';

export type HajjType = 'tamattu' | 'qiran' | 'ifrad';
export type MasharSiteId = 'haram' | 'mina' | 'arafat' | 'muzdalifah' | 'jamarat';
export type JamaratPillarId = 'sughra' | 'wusta' | 'aqabah';

export interface HajjTypeOption {
  id: HajjType;
  titleAr: string;
  titleEn: string;
  badgeAr: string;
  badgeEn: string;
  summaryAr: string;
  summaryEn: string;
  ihramCountAr: string;
  ihramCountEn: string;
  hadyAr: string;
  hadyEn: string;
  saiCountAr: string;
  saiCountEn: string;
}

export const HAJJ_TYPE_OPTIONS: HajjTypeOption[] = [
  {
    id: 'tamattu',
    titleAr: 'حج التمتع',
    titleEn: 'Hajj al-Tamattu‘',
    badgeAr: 'الأكثر شيوعاً',
    badgeEn: 'Most Common',
    summaryAr:
      'يُحرم المعتمر بالعمرة أولاً في أشهر الحج ويطوف ويسعى ويتحلل تحللاً كاملاً بمكة، ثم يُحرم بالحج يوم 8 ذو الحجة.',
    summaryEn:
      'Enter Ihram for Umrah first, complete Tawaf, Sa‘i and Tahallul in Makkah, then re-enter Ihram for Hajj on 8 Dhul-Hijjah.',
    ihramCountAr: 'إحرامان (للعمرة ثم للحج)',
    ihramCountEn: 'Two Ihrams (Umrah, then Hajj)',
    hadyAr: 'يجب عليه الهدي',
    hadyEn: 'Hady sacrifice obligatory',
    saiCountAr: 'سعيان (للعمرة وللحج)',
    saiCountEn: 'Two Sa‘is (Umrah & Hajj)',
  },
  {
    id: 'qiran',
    titleAr: 'حج القِران',
    titleEn: 'Hajj al-Qiran',
    badgeAr: 'نسك متصل',
    badgeEn: 'Combined Ritual',
    summaryAr:
      'يُحرم بالحج والعمرة معاً بنية واحدة من الميقات، ويؤدي طواف القدوم، ويبقى على إحرامه دون تحلل حتى يوم النحر.',
    summaryEn:
      'Enter single Ihram for both Umrah and Hajj together at the Miqat, perform Tawaf al-Qudum, and stay in Ihram until 10 Dhul-Hijjah.',
    ihramCountAr: 'إحرام واحد متصل',
    ihramCountEn: 'Single continuous Ihram',
    hadyAr: 'يجب عليه الهدي',
    hadyEn: 'Hady sacrifice obligatory',
    saiCountAr: 'سعي واحد فقط',
    saiCountEn: 'One Sa‘i only',
  },
  {
    id: 'ifrad',
    titleAr: 'حج الإفراد',
    titleEn: 'Hajj al-Ifrad',
    badgeAr: 'بلا هدي واجب',
    badgeEn: 'No Obligatory Hady',
    summaryAr:
      'يُحرم بالحج وحده من الميقات دون عمرة، ويؤدي طواف القدوم، ويبقى محرماً حتى يوم العيد، ولا يجب عليه الهدي.',
    summaryEn:
      'Enter Ihram for Hajj alone without Umrah, perform Tawaf al-Qudum, remain in Ihram until Eid, and no Hady is obligatory.',
    ihramCountAr: 'إحرام واحد للحج فقط',
    ihramCountEn: 'Single Ihram for Hajj only',
    hadyAr: 'لا هدي عليه',
    hadyEn: 'No Hady required',
    saiCountAr: 'سعي واحد فقط',
    saiCountEn: 'One Sa‘i only',
  },
];

export interface MasharSiteMeta {
  id: MasharSiteId;
  nameAr: string;
  nameEn: string;
  shortAr: string;
  shortEn: string;
  defaultLighting: LightingPreset;
}

export const MASHAIR_SITES: MasharSiteMeta[] = [
  {
    id: 'haram',
    nameAr: 'المسجد الحرام',
    nameEn: 'Masjid al-Haram',
    shortAr: 'الحرم',
    shortEn: 'Haram',
    defaultLighting: 'day',
  },
  {
    id: 'mina',
    nameAr: 'مِشعر منى',
    nameEn: 'Mina Valley',
    shortAr: 'منى',
    shortEn: 'Mina',
    defaultLighting: 'day',
  },
  {
    id: 'arafat',
    nameAr: 'مِشعر عرفات',
    nameEn: 'Plain of Arafat',
    shortAr: 'عرفات',
    shortEn: 'Arafat',
    defaultLighting: 'day',
  },
  {
    id: 'muzdalifah',
    nameAr: 'مِشعر مزدلفة',
    nameEn: 'Muzdalifah',
    shortAr: 'مزدلفة',
    shortEn: 'Muzdalifah',
    defaultLighting: 'night',
  },
  {
    id: 'jamarat',
    nameAr: 'منشأة الجمرات',
    nameEn: 'Jamarat Bridge',
    shortAr: 'الجمرات',
    shortEn: 'Jamarat',
    defaultLighting: 'day',
  },
];

export interface HajjDuaItem {
  titleAr: string;
  titleEn: string;
  arabic: string;
  en: string;
  noteAr?: string;
  noteEn?: string;
}

export type HajjRitualKind =
  | 'miqat'
  | 'haram_tawaf_umrah'
  | 'haram_tawaf_qudum'
  | 'haram_maqam'
  | 'haram_zamzam'
  | 'haram_safa_approach'
  | 'haram_sai'
  | 'haram_tahallul_umrah'
  | 'makkah_reihram'
  | 'mina_tarwiyah'
  | 'arafat_wuquf'
  | 'muzdalifah_night'
  | 'jamarat_aqabah'
  | 'hady_sacrifice'
  | 'halq_tahallul_asghar'
  | 'haram_tawaf_ifadah'
  | 'mina_tashreeq'
  | 'jamarat_three'
  | 'haram_tawaf_wada';

export interface HajjTourStep {
  id: string;
  phase: number;
  hijriDateAr: string;
  hijriDateEn: string;
  site: MasharSiteId;
  ritualKind: HajjRitualKind;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  instructionAr: string;
  instructionEn: string;
  recommendedLighting: LightingPreset;
  /** True ONLY during Tawaf al-Umrah and Tawaf al-Qudum for men/boys */
  idtiba: boolean;
  /** True when male character wears modest regular Thobe (post-Umrah in Tamattu', post-Tahallul on 10th for all) */
  wearingRegularClothes: boolean;
  /** True after hair trim/shave */
  hairShort: boolean;
  /** Jamarat pillars required at this station in exact geographic order */
  jamaratPillars?: JamaratPillarId[];
  /** Interactive action embedded at this step */
  interactiveAction?: 'pick-pebbles' | 'throw-jamarat' | 'offer-hady';
  durationSec: number;
  duas: HajjDuaItem[];
}

export const MASHAR_SUPPLICATIONS: Record<MasharSiteId, HajjDuaItem[]> = {
  haram: [
    {
      titleAr: 'التلبية من الميقات وفي الطريق',
      titleEn: 'Talbiyah upon Entering Ihram',
      arabic: 'لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ، لَبَّيْكَ لَا شَرِيكَ لَكَ لَبَّيْكَ، إِنَّ الْحَمْدَ وَالنِّعْمَةَ لَكَ وَالْمُلْكَ، لَا شَرِيكَ لَكَ',
      en: 'Here I am at Your service, O Allah, here I am. Here I am, You have no partner, here I am. Truly all praise, grace, and dominion belong to You; You have no partner.',
    },
    {
      titleAr: 'الدعاء بين الركن اليماني والحجر الأسود',
      titleEn: 'Between Yamani Corner & Black Stone',
      arabic: '﴿ رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ ﴾',
      en: 'Our Lord, grant us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.',
    },
    {
      titleAr: 'ذكر الصفا والمروة والسعي',
      titleEn: 'At Safa, Marwah & During Sa‘i',
      arabic: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ، أَنْجَزَ وَعْدَهُ، وَنَصَرَ عَبْدَهُ، وَهَزَمَ الْأَحْزَابَ وَحْدَهُ — رَبِّ اغْفِرْ وَارْحَمْ إِنَّكَ أَنْتَ الْأَعَزُّ الْأَكْرَمُ',
      en: 'None has the right to be worshipped except Allah alone; He fulfilled His promise, granted victory to His servant, and defeated the confederates alone. My Lord, forgive and have mercy; You are the Mighty, the Generous.',
    },
    {
      titleAr: 'صلاة ركعتي الطواف خلف مقام إبراهيم',
      titleEn: 'Two Rak‘ahs Behind Maqam Ibrahim',
      arabic: '﴿ وَاتَّخِذُوا مِن مَّقَامِ إِبْرَاهِيمَ مُصَلًّى ﴾ · يُسن قراءة ﴿قُلْ يَا أَيُّهَا الْكَافِرُونَ﴾ في الركعة الأولى و﴿قُلْ هُوَ اللَّهُ أَحَدٌ﴾ في الثانية',
      en: '“And take the Maqam of Ibrahim as a place of prayer.” Recite Surah al-Kafirun in the first Rak‘ah and Surah al-Ikhlas in the second.',
    },
    {
      titleAr: 'الدعاء عند شرب ماء زمزم',
      titleEn: 'Supplication When Drinking Zamzam Water',
      arabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا وَاسِعًا، وَشِفَاءً مِنْ كُلِّ دَاءٍ',
      en: 'O Allah, I ask You for beneficial knowledge, abundant provision, and healing from every ailment.',
    },
  ],
  mina: [
    {
      titleAr: 'ذكر يوم التروية وأيام منى',
      titleEn: 'Dhikr in Mina (Tarwiyah & Tashreeq)',
      arabic: 'اللَّهُ أَكْبَرُ، اللَّهُ أَكْبَرُ، لَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ، اللَّهُ أَكْبَرُ، وَلِلَّهِ الْحَمْدُ',
      en: 'Allah is the Greatest, Allah is the Greatest, there is no deity worthy of worship except Allah; Allah is the Greatest, Allah is the Greatest, and to Allah belongs all praise.',
      noteAr: 'يُستحب الإكثار من التلبية حتى رمي جمرة العقبة، ثم التكبير المقيد والمطلق أيام التشريق.',
      noteEn: 'Recite Talbiyah frequently until stoning Aqabah, then Takbeer throughout the days of Tashreeq.',
    },
    {
      titleAr: 'دعاء قبول المناسك في منى',
      titleEn: 'Supplication for Accepted Hajj',
      arabic: 'اللَّهُمَّ اجْعَلْهُ حَجًّا مَبْرُورًا، وَذَنْبًا مَغْفُورًا، وَسَعْيًا مَشْكُورًا، وَتَقَبَّلْ مِنَّا إِنَّكَ أَنْتَ السَّمِيعُ الْعَلِيمُ',
      en: 'O Allah, make it an accepted Hajj, a forgiven sin, and a commended endeavor, and accept it from us.',
    },
  ],
  arafat: [
    {
      titleAr: 'أفضل ما قيل يوم عرفة',
      titleEn: 'Best Supplication on the Day of Arafah',
      arabic: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
      en: 'There is no deity worthy of worship except Allah alone, without partner; to Him belongs all sovereignty and praise, and He is over all things omnipotent.',
      noteAr: 'قال ﷺ: «خَيْرُ الدُّعَاءِ دُعَاءُ يَوْمِ عَرَفَةَ، وَخَيْرُ مَا قُلْتُ أَنَا وَالنَّبِيُّونَ مِنْ قَبْلِي: لَا إِلَهَ إِلَّا اللَّهُ...»',
      noteEn: 'The Prophet ﷺ said: "The best supplication is the supplication on the Day of Arafah..."',
    },
    {
      titleAr: 'دعاء الجامع في عرفات',
      titleEn: 'Comprehensive Dua at Mount of Mercy',
      arabic: 'اللَّهُمَّ لَكَ الْحَمْدُ كَالَّذِي تَقُولُ وَخَيْرًا مِمَّا نَقُولُ، اللَّهُمَّ لَكَ صَلَاتِي وَنُسُكِي وَمَحْيَايَ وَمَمَاتِي، اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنْ عَذَابِ الْقَبْرِ وَوَسْوَاسِ الصَّدْرِ وَشَتَاتِ الْأَمْرِ',
      en: 'O Allah, to You belongs praise like what You say and better than what we say. To You belong my prayer, my sacrifice, my life and my death.',
    },
    {
      titleAr: 'دعاء العتق والمغفرة قبل الغروب',
      titleEn: 'Dua for Forgiveness Before Sunset',
      arabic: 'اللَّهُمَّ اغْفِرْ لِي وَلِوَالِدَيَّ وَلِلْمُؤْمِنِينَ، وَأَعْتِقْ رِقَابَنَا مِنَ النَّارِ، وَآتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً',
      en: 'O Allah, forgive me, my parents, and the believers, free us from the Fire, and grant us good in both worlds.',
    },
  ],
  muzdalifah: [
    {
      titleAr: 'الذكر عند المشعر الحرام بمزدلفة',
      titleEn: 'Dhikr at Al-Mash‘ar Al-Haram',
      arabic: '﴿ فَإِذَا أَفَضْتُم مِّنْ عَرَفَاتٍ فَاذْكُرُوا اللَّهَ عِندَ الْمَشْعَرِ الْحَرَامِ وَاذْكُرُوهُ كَمَا هَدَاكُمْ ﴾',
      en: 'Then when you depart from Arafat, remember Allah at al-Mash‘ar al-Haram and remember Him as He has guided you.',
      noteAr: 'يُصلى المغرب والعشاء جمعاً وقصراً بأذان واحد وإقامتين، ويُلتقط حصى الجمرات بحجم حبة الحمص/الفول الصغير.',
      noteEn: 'Pray Maghrib & Isha combined and shortened, rest overnight, and gather small chickpea-sized pebbles.',
    },
    {
      titleAr: 'تكبير وتهليل الفجر بالمشعر الحرام',
      titleEn: 'Fajr Standing & Dua in Muzdalifah',
      arabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الثَّبَاتَ فِي الْأَمْرِ، وَالْعَزِيمَةَ عَلَى الرُّشْدِ، وَشُكْرَ نِعْمَتِكَ وَحُسْنَ عِبَادَتِكَ',
      en: 'O Allah, I ask You for steadfastness in faith, resolve upon guidance, gratitude for Your blessings, and excellence in worship.',
    },
  ],
  jamarat: [
    {
      titleAr: 'التكبير مع كل حصاة عند الرمي',
      titleEn: 'Takbeer with Each Pebble Thrown',
      arabic: 'بِسْمِ اللَّهِ، وَاللَّهُ أَكْبَرُ، رَغْمًا لِلشَّيْطَانِ وَرِضًا لِلرَّحْمَنِ، اللَّهُمَّ اجْعَلْهُ حَجًّا مَبْرُورًا وَذَنْبًا مَغْفُورًا',
      en: 'In the name of Allah, Allah is the Greatest — in defiance of Shaytan and seeking the pleasure of the Most Merciful.',
      noteAr: 'تُرمى كل حصاة على حدة داخل الحوض مع قول: «الله أكبر»، لا يُرمى جميع الحصى دفعة واحدة.',
      noteEn: 'Throw each of the 7 pebbles individually into the basin while saying "Allahu Akbar".',
    },
    {
      titleAr: 'الوقوف للدعاء بعد الصغرى والوسطى',
      titleEn: 'Standing Facing Qiblah After Small & Middle Jamarat',
      arabic: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ، اللَّهُمَّ تَقَبَّلْ مِنَّا وَتُبْ عَلَيْنَا، وَاهْدِنَا وَارْزُقْنَا الْعَفْوَ وَالْعَافِيَةَ',
      en: 'All praise is due to Allah, Lord of all worlds. O Allah, accept from us, forgive us, and grant us pardon and well-being.',
      noteAr: 'يُسن الوقوف طويلاً مستقبلاً القبلة رافعاً اليدين للدعاء بعد الجمرة الصغرى والوسطى، ولا يُوقف بعد جمرة العقبة الكبرى.',
      noteEn: 'Stand facing the Qiblah raising hands in long Dua after Small and Medium Jamarat; do not stop after Aqabah.',
    },
  ],
};

export function getHajjTourSteps(
  type: HajjType,
  qiranIfradAdvancedSai = true
): HajjTourStep[] {
  const steps: HajjTourStep[] = [];

  // =========================================================================
  // PHASE 1: الميقات والمسجد الحرام (قبل 8 ذو الحجة)
  // =========================================================================
  if (type === 'tamattu') {
    steps.push(
      {
        id: 'p1-miqat-tamattu',
        phase: 1,
        hijriDateAr: 'قبل 8 ذو الحجة',
        hijriDateEn: 'Before 8 Dhul-Hijjah',
        site: 'haram',
        ritualKind: 'miqat',
        titleAr: 'الإحرام بالعمرة من الميقات',
        titleEn: 'Ihram for Umrah at the Miqat',
        subtitleAr: 'حج التمتع — المرحلة 1',
        subtitleEn: 'Tamattu‘ — Phase 1',
        instructionAr:
          'يُحرم المسلم من الميقات بالعمرة قائلاً: «لبيك اللهم عمرة متمتعاً بها إلى الحج»، ويلتزم الذكور بملابس الإحرام غير المخيطة والنساء باللباس الشرعي المحتشم.',
        instructionEn:
          'Enter Ihram at the Miqat with the intention for Umrah ("Labbayka Allahumma ‘Umrah"), wearing Ihram garments and reciting Talbiyah.',
        recommendedLighting: 'day',
        idtiba: false,
        wearingRegularClothes: false,
        hairShort: false,
        durationSec: 5,
        duas: [MASHAR_SUPPLICATIONS.haram[0]],
      },
      {
        id: 'p1-tawaf-umrah',
        phase: 1,
        hijriDateAr: 'قبل 8 ذو الحجة',
        hijriDateEn: 'Before 8 Dhul-Hijjah',
        site: 'haram',
        ritualKind: 'haram_tawaf_umrah',
        titleAr: 'طواف العمرة (7 أشواط بالاضطباع)',
        titleEn: 'Tawaf al-Umrah (7 Circuits + Idtiba‘)',
        subtitleAr: 'المسجد الحرام — الكعبة المشرفة',
        subtitleEn: 'Masjid al-Haram — Holy Kaaba',
        instructionAr:
          'يدخل الحاج من باب الملك عبدالعزيز وصولاً للحجر الأسود، ويضطبع الرجل في طواف العمرة ويرمل في الأشواط الثلاثة الأولى، ويطوف 7 أشواط عكس عقارب الساعة حول الكعبة المشرفة.',
        instructionEn:
          'Enter via King Abdulaziz Gate to the Black Stone, perform 7 Tawaf circuits counterclockwise around the Holy Kaaba with Idtiba‘ and Ramal in the first 3 laps.',
        recommendedLighting: 'day',
        idtiba: true,
        wearingRegularClothes: false,
        hairShort: false,
        durationSec: 155,
        duas: [MASHAR_SUPPLICATIONS.haram[1]],
      },
      {
        id: 'p1-maqam-umrah',
        phase: 1,
        hijriDateAr: 'قبل 8 ذو الحجة',
        hijriDateEn: 'Before 8 Dhul-Hijjah',
        site: 'haram',
        ritualKind: 'haram_maqam',
        titleAr: 'صلاة ركعتين خلف مقام إبراهيم',
        titleEn: 'Praying Two Rak‘ahs Behind Maqam Ibrahim',
        subtitleAr: 'المسجد الحرام — مقام إبراهيم عليه السلام',
        subtitleEn: 'Masjid al-Haram — Behind Maqam Ibrahim',
        instructionAr:
          'بعد إتمام طواف العمرة يغطي الرجل كتفيه (يزيل الاضطباع)، ويتجه خلف مقام إبراهيم عليه السلام ليصلي ركعتين خفيفتين يقرأ فيهما بالكافرون والإخلاص.',
        instructionEn:
          'After completing Tawaf al-Umrah, cover both shoulders, step behind Maqam Ibrahim, and pray two light Rak‘ahs reciting Surah al-Kafirun and Surah al-Ikhlas.',
        recommendedLighting: 'day',
        idtiba: false,
        wearingRegularClothes: false,
        hairShort: false,
        durationSec: 34,
        duas: [MASHAR_SUPPLICATIONS.haram[3]],
      },
      {
        id: 'p1-zamzam-umrah',
        phase: 1,
        hijriDateAr: 'قبل 8 ذو الحجة',
        hijriDateEn: 'Before 8 Dhul-Hijjah',
        site: 'haram',
        ritualKind: 'haram_zamzam',
        titleAr: 'الشرب من ماء زمزم والدعاء',
        titleEn: 'Drinking Zamzam Water & Supplicating',
        subtitleAr: 'المسجد الحرام — سبيل ماء زمزم',
        subtitleEn: 'Masjid al-Haram — Zamzam Station',
        instructionAr:
          'يتجه الحاج إلى ماء زمزم بعد صلاة ركعتي الطواف، فيشرب منه متضلعاً ويدعو الله بخيري الدنيا والآخرة قبل التوجه إلى المسعى.',
        instructionEn:
          'After the two Rak‘ahs, walk to the Zamzam station, drink blessed Zamzam water, and make heartfelt Dua before heading to Al-Mas‘a.',
        recommendedLighting: 'day',
        idtiba: false,
        wearingRegularClothes: false,
        hairShort: false,
        durationSec: 14,
        duas: [MASHAR_SUPPLICATIONS.haram[4]],
      },
      {
        id: 'p1-safa-umrah',
        phase: 1,
        hijriDateAr: 'قبل 8 ذو الحجة',
        hijriDateEn: 'Before 8 Dhul-Hijjah',
        site: 'haram',
        ritualKind: 'haram_safa_approach',
        titleAr: 'التوجه إلى الصفا والصعود عليه',
        titleEn: 'Heading to & Ascending Mount Safa',
        subtitleAr: 'المسعى — التوجه نحو جبل الصفا',
        subtitleEn: 'Al-Mas‘a — Approaching Mount Safa',
        instructionAr:
          'يتجه الحاج من ماء زمزم نحو جبل الصفا قارئاً ﴿إِنَّ الصَّفَا وَالْمَرْوَةَ مِن شَعَائِرِ اللَّهِ...﴾ ويرقى على الصفا مستقبلاً الكعبة المشرفة لبدء السعي.',
        instructionEn:
          'Walk from Zamzam toward Mount Safa reciting Ayah 2:158 and ascend onto Safa facing the Kaaba to begin Sa‘i.',
        recommendedLighting: 'day',
        idtiba: false,
        wearingRegularClothes: false,
        hairShort: false,
        durationSec: 8,
        duas: [MASHAR_SUPPLICATIONS.haram[2]],
      },
      {
        id: 'p1-sai-umrah',
        phase: 1,
        hijriDateAr: 'قبل 8 ذو الحجة',
        hijriDateEn: 'Before 8 Dhul-Hijjah',
        site: 'haram',
        ritualKind: 'haram_sai',
        titleAr: 'سعي العمرة بين الصفا والمروة (7 أشواط)',
        titleEn: 'Sa‘i of Umrah (7 Laps)',
        subtitleAr: 'المسعى — الصفا والمروة',
        subtitleEn: 'Al-Mas‘a — Safa & Marwah',
        instructionAr:
          'يرفع الحاج يديه على جبل الصفا مستقبلاً الكعبة فيكبر ويدعو ثلاث مرات، ثم يبدأ السعي 7 أشواط (يبدأ بالصفا ويختم بالوقوف والدعاء على جبل المروة) بملابس الإحرام مع الهرولة للرجال بين العلمين الأخضرين وتغطية الكتفين.',
        instructionEn:
          'Raise your hands atop Mount Safa facing the Kaaba for Takbeer and Dua (3x), then perform 7 laps between Safa and Marwah in Ihram—concluding atop Mount Marwah with Dua—with brisk jogging for men between the green markers.',
        recommendedLighting: 'day',
        idtiba: false,
        wearingRegularClothes: false,
        hairShort: false,
        durationSec: 162,
        duas: [MASHAR_SUPPLICATIONS.haram[2]],
      },
      {
        id: 'p1-tahallul-umrah',
        phase: 1,
        hijriDateAr: 'قبل 8 ذو الحجة (بمكة)',
        hijriDateEn: 'Before 8 Dhul-Hijjah (Makkah)',
        site: 'haram',
        ritualKind: 'haram_tahallul_umrah',
        titleAr: 'الحلق أو التقصير والتحلل الكامل في منطقة الحلاقة',
        titleEn: 'Barber Salon Halq/Taqsir & Full Tahallul',
        subtitleAr: 'منطقة الحلاقة — الدخول بالإحرام والتحلل داخل الصالون',
        subtitleEn: 'Barber Plaza — Enter in Ihram & Complete Tahallul Inside',
        instructionAr:
          'عقب الدعاء على جبل المروة في الشوط السابع، ينتقل الحاج بملابس الإحرام إلى منطقة الحلاقة ويدخل الصالون للحلق أو التقصير؛ وعند إتمامه يتحول مظهره إلى حليق الرأس بالثوب الأبيض العادي ويخرج متحللاً (وتقصر المرأة قدر أنملة في ستر) حتى صباح يوم التروية.',
        instructionEn:
          'After completing Dua on Mount Marwah, enter the exterior Barber Salon in Ihram for Halq or Taqsir; once complete inside, change into regular white Thobe (women trim a fingertip length modestly) and exit in full Tahallul until 8 Dhul-Hijjah.',
        recommendedLighting: 'sunset',
        idtiba: false,
        wearingRegularClothes: false,
        hairShort: false,
        durationSec: 24,
        duas: [MASHAR_SUPPLICATIONS.haram[2]],
      }
    );
  } else {
    const isQiran = type === 'qiran';
    steps.push(
      {
        id: 'p1-miqat-qi',
        phase: 1,
        hijriDateAr: 'قبل 8 ذو الحجة',
        hijriDateEn: 'Before 8 Dhul-Hijjah',
        site: 'haram',
        ritualKind: 'miqat',
        titleAr: isQiran ? 'الإحرام بالحج والعمرة معاً (القِران)' : 'الإحرام بالحج وحده (الإفراد)',
        titleEn: isQiran ? 'Ihram for Hajj & Umrah Together' : 'Ihram for Hajj Alone (Ifrad)',
        subtitleAr: isQiran ? 'حج القِران — المرحلة 1' : 'حج الإفراد — المرحلة 1',
        subtitleEn: isQiran ? 'Qiran — Phase 1' : 'Ifrad — Phase 1',
        instructionAr: isQiran
          ? 'يُحرم القارن من الميقات قائلاً: «لبيك اللهم عمرة وحجاً» ويبقى على إحرامه متصلاً دون تحلل حتى يوم النحر.'
          : 'يُحرم المفرد من الميقات قائلاً: «لبيك اللهم حجاً» دون عمرة، ويبقى على إحرامه حتى يوم النحر ولا هدي عليه.',
        instructionEn: isQiran
          ? 'Enter Ihram for both Umrah & Hajj together ("Labbayka ‘Umratan wa Hajjan") and remain in Ihram until 10 Dhul-Hijjah.'
          : 'Enter Ihram for Hajj alone ("Labbayka Hajjan") and remain in Ihram until 10 Dhul-Hijjah.',
        recommendedLighting: 'day',
        idtiba: false,
        wearingRegularClothes: false,
        hairShort: false,
        durationSec: 5,
        duas: [MASHAR_SUPPLICATIONS.haram[0]],
      },
      {
        id: 'p1-tawaf-qudum',
        phase: 1,
        hijriDateAr: 'قبل 8 ذو الحجة',
        hijriDateEn: 'Before 8 Dhul-Hijjah',
        site: 'haram',
        ritualKind: 'haram_tawaf_qudum',
        titleAr: 'طواف القدوم (7 أشواط بالاضطباع)',
        titleEn: 'Tawaf al-Qudum (7 Circuits + Idtiba‘)',
        subtitleAr: 'المسجد الحرام — تحية البيت العتيق',
        subtitleEn: 'Masjid al-Haram — Arrival Tawaf',
        instructionAr:
          'يدخل الحاج عبر باب الملك عبدالعزيز نحو المطاف ويؤدي طواف القدوم 7 أشواط بالاضطباع للرجال والرمل في الأشواط الثلاثة الأولى ويبقى بملابس الإحرام.',
        instructionEn:
          'Enter via King Abdulaziz Gate and perform 7 circuits of Tawaf al-Qudum with Idtiba‘ for men and Ramal in the first 3 circuits while remaining in Ihram.',
        recommendedLighting: 'day',
        idtiba: true,
        wearingRegularClothes: false,
        hairShort: false,
        durationSec: 145,
        duas: [MASHAR_SUPPLICATIONS.haram[1]],
      },
      {
        id: 'p1-maqam-qudum',
        phase: 1,
        hijriDateAr: 'قبل 8 ذو الحجة',
        hijriDateEn: 'Before 8 Dhul-Hijjah',
        site: 'haram',
        ritualKind: 'haram_maqam',
        titleAr: 'صلاة ركعتين خلف مقام إبراهيم',
        titleEn: 'Praying Two Rak‘ahs Behind Maqam Ibrahim',
        subtitleAr: 'المسجد الحرام — بعد طواف القدوم',
        subtitleEn: 'Masjid al-Haram — After Tawaf al-Qudum',
        instructionAr:
          'بعد إتمام طواف القدوم يغطي الرجل كتفيه ويصلي ركعتين خلف مقام إبراهيم عليه السلام بملابس الإحرام.',
        instructionEn:
          'After Tawaf al-Qudum, cover both shoulders and pray two Rak‘ahs behind Maqam Ibrahim while remaining in Ihram.',
        recommendedLighting: 'day',
        idtiba: false,
        wearingRegularClothes: false,
        hairShort: false,
        durationSec: 34,
        duas: [MASHAR_SUPPLICATIONS.haram[3]],
      },
      {
        id: 'p1-zamzam-qudum',
        phase: 1,
        hijriDateAr: 'قبل 8 ذو الحجة',
        hijriDateEn: 'Before 8 Dhul-Hijjah',
        site: 'haram',
        ritualKind: 'haram_zamzam',
        titleAr: 'الشرب من ماء زمزم والدعاء',
        titleEn: 'Drinking Zamzam Water & Supplicating',
        subtitleAr: 'المسجد الحرام — سبيل ماء زمزم',
        subtitleEn: 'Masjid al-Haram — Zamzam Station',
        instructionAr:
          'يتوجه الحاج إلى ماء زمزم بعد صلاة الركعتين خلف المقام، فيشرب من ماء زمزم ويدعو الله مع بقائه على إحرامه.',
        instructionEn:
          'After praying behind Maqam Ibrahim, drink blessed Zamzam water and supplicate while remaining in Ihram.',
        recommendedLighting: 'day',
        idtiba: false,
        wearingRegularClothes: false,
        hairShort: false,
        durationSec: 14,
        duas: [MASHAR_SUPPLICATIONS.haram[4]],
      }
    );

    if (qiranIfradAdvancedSai) {
      steps.push(
        {
          id: 'p1-safa-advanced',
          phase: 1,
          hijriDateAr: 'قبل 8 ذو الحجة',
          hijriDateEn: 'Before 8 Dhul-Hijjah',
          site: 'haram',
          ritualKind: 'haram_safa_approach',
          titleAr: 'التوجه إلى الصفا والصعود عليه',
          titleEn: 'Heading to & Ascending Mount Safa',
          subtitleAr: 'المسعى — التوجه نحو جبل الصفا',
          subtitleEn: 'Al-Mas‘a — Approaching Mount Safa',
          instructionAr:
            'يتجه الحاج من ماء زمزم نحو جبل الصفا قارئاً آية السعي ويرقى على الصفا مستقبلاً الكعبة تمهيداً لبدء سعي الحج المقدم.',
          instructionEn:
            'Walk from Zamzam toward Mount Safa and ascend onto Safa facing the Kaaba to begin Advance Sa‘i.',
          recommendedLighting: 'day',
          idtiba: false,
          wearingRegularClothes: false,
          hairShort: false,
          durationSec: 8,
          duas: [MASHAR_SUPPLICATIONS.haram[2]],
        },
        {
          id: 'p1-sai-advanced',
          phase: 1,
          hijriDateAr: 'قبل 8 ذو الحجة',
          hijriDateEn: 'Before 8 Dhul-Hijjah',
          site: 'haram',
          ritualKind: 'haram_sai',
          titleAr: 'سعي الحج المقدم (وبقاء الإحرام)',
          titleEn: 'Advance Sa‘i of Hajj (Remain in Ihram)',
          subtitleAr: 'المسعى — لا تحلل بعده',
          subtitleEn: 'Al-Mas‘a — Stay in Ihram',
          instructionAr:
            'يرفع الحاج يديه على جبل الصفا مستقبلاً الكعبة للدعاء ثلاث مرات، ثم يؤدي سعي الحج (7 أشواط) ويختم بالدعاء على جبل المروة بملابس الإحرام دون تحلل حتى يوم التروية.',
          instructionEn:
            'Raise your hands atop Mount Safa facing the Kaaba for Dua (3x), then perform the single obligatory Sa‘i of Hajj (7 laps) ending atop Mount Marwah while remaining in Ihram.',
          recommendedLighting: 'day',
          idtiba: false,
          wearingRegularClothes: false,
          hairShort: false,
          durationSec: 162,
          duas: [MASHAR_SUPPLICATIONS.haram[2]],
        }
      );
    }
  }

  // =========================================================================
  // PHASE 2: يوم التروية - 8 ذو الحجة
  // =========================================================================
  if (type === 'tamattu') {
    steps.push({
      id: 'p2-reihram-makkah',
      phase: 2,
      hijriDateAr: '8 ذو الحجة — يوم التروية',
      hijriDateEn: '8 Dhul-Hijjah — Day of Tarwiyah',
      site: 'haram',
      ritualKind: 'makkah_reihram',
      titleAr: 'الإحرام بالحج مجدداً والتوجه إلى منى',
      titleEn: 'Re-entering Ihram for Hajj & Heading to Mina',
      subtitleAr: 'صباح 8 ذو الحجة — بداية مناسك الحج',
      subtitleEn: 'Morning of 8 Dhul-Hijjah — Start of Hajj',
      instructionAr:
        'صباح يوم التروية يغتسل المتمتع ويرتدي ملابس الإحرام البيضاء من جديد قائلاً: «لبيك اللهم حجاً»، ثم ينطلق ملبّياً نحو مشعر منى.',
      instructionEn:
        'On the morning of 8 Dhul-Hijjah, put white Ihram garments back on, recite Labbayka Allahumma Hajjan, and set out toward Mina.',
      recommendedLighting: 'day',
      idtiba: false,
      wearingRegularClothes: false,
      hairShort: true,
      durationSec: 11,
      duas: [MASHAR_SUPPLICATIONS.haram[0]],
    });
  }

  steps.push({
    id: 'p2-mina-tarwiyah',
    phase: 2,
    hijriDateAr: '8 ذو الحجة — يوم التروية',
    hijriDateEn: '8 Dhul-Hijjah — Day of Tarwiyah',
    site: 'mina',
    ritualKind: 'mina_tarwiyah',
    titleAr: 'التوجه إلى منى وأداء الصلوات قصراً والمبيت',
    titleEn: 'Arrival in Mina, Qasr Prayers & Overnight Stay',
    subtitleAr: 'مِشعر منى — مدينة الخيام البيضاء',
    subtitleEn: 'Mina Valley — Tent City & Masjid Al-Khayf',
    instructionAr:
      'يتوجه جميع الحجاج (متمتع وقارن ومفرد) إلى وادي منى، ويصلون الظهر والعصر والمغرب والعشاء والفجر قصراً في أوقاتها دون جمع، ويبيتون فيها ليلة التاسع.',
    instructionEn:
      'All pilgrims arrive at Mina Valley, pray Dhuhr, Asr, Maghrib, Isha & Fajr shortened (Qasr) at their respective times, and stay overnight.',
    recommendedLighting: 'day',
    idtiba: false,
    wearingRegularClothes: false,
    hairShort: type === 'tamattu',
    durationSec: 34,
    duas: MASHAR_SUPPLICATIONS.mina,
  });

  // =========================================================================
  // PHASE 3: يوم عرفة - 9 ذو الحجة
  // =========================================================================
  steps.push({
    id: 'p3-arafat-wuquf',
    phase: 3,
    hijriDateAr: '9 ذو الحجة — يوم عرفة',
    hijriDateEn: '9 Dhul-Hijjah — Day of Arafah',
    site: 'arafat',
    ritualKind: 'arafat_wuquf',
    titleAr: 'الوقوف بعرفات والدعاء عند جبل الرحمة',
    titleEn: 'Standing at Arafat & Dua near Jabal al-Rahmah',
    subtitleAr: 'مِشعر عرفات — الركن الأعظم للحج',
    subtitleEn: 'Plain of Arafat — Masjid Namirah & Mount of Mercy',
    instructionAr:
      'ينتقل الحاج صباح 9 ذو الحجة إلى عرفات، يصلي الظهر والعصر جمع تقديم وقصراً بمسجد نمرة، ثم يقف مستقبل القبلة رافعاً يديه بالدعاء والتهليل حتى غروب الشمس.',
    instructionEn:
      'Arrive at Arafat, pray Dhuhr & Asr combined/shortened at Masjid Namirah, then stand facing Qiblah raising hands in heartfelt Dua around Jabal al-Rahmah until sunset.',
    recommendedLighting: 'sunset',
    idtiba: false,
    wearingRegularClothes: false,
    hairShort: type === 'tamattu',
    durationSec: 18,
    duas: MASHAR_SUPPLICATIONS.arafat,
  });

  // =========================================================================
  // PHASE 4: ليلة النحر - ليلة 10 ذو الحجة
  // =========================================================================
  steps.push({
    id: 'p4-muzdalifah-night',
    phase: 4,
    hijriDateAr: 'ليلة 10 ذو الحجة — ليلة النحر',
    hijriDateEn: 'Night of 10 Dhul-Hijjah — Muzdalifah',
    site: 'muzdalifah',
    ritualKind: 'muzdalifah_night',
    titleAr: 'المبيت بمزدلفة وجمع المغرب والعشاء والتقاط الحصى',
    titleEn: 'Muzdalifah Overnight, Combined Prayer & Pebble Picking',
    subtitleAr: 'مِشعر مزدلفة — تحت السماء المرصعة بالنجوم',
    subtitleEn: 'Muzdalifah — Masjid Al-Mash‘ar Al-Haram',
    instructionAr:
      'بعد غروب شمس عرفة ينفر الحاج إلى مزدلفة بسكينة، فيصلي المغرب والعشاء جمعاً وقصراً، ويبيت حتى الفجر، ويلتقط حصى الجمرات من الأرض الحصوية.',
    instructionEn:
      'After sunset depart for Muzdalifah, pray Maghrib & Isha combined and shortened, rest under the starry sky, and gather Jamarat pebbles.',
    recommendedLighting: 'night',
    idtiba: false,
    wearingRegularClothes: false,
    hairShort: type === 'tamattu',
    interactiveAction: 'pick-pebbles',
    durationSec: 36,
    duas: MASHAR_SUPPLICATIONS.muzdalifah,
  });

  // =========================================================================
  // PHASE 5: يوم النحر / العيد - 10 ذو الحجة
  // =========================================================================
  steps.push({
    id: 'p5-jamarat-aqabah',
    phase: 5,
    hijriDateAr: '10 ذو الحجة — يوم النحر (العيد)',
    hijriDateEn: '10 Dhul-Hijjah — Day of Eid (Nahr)',
    site: 'jamarat',
    ritualKind: 'jamarat_aqabah',
    titleAr: 'رمي جمرة العقبة الكبرى (7 حصيات)',
    titleEn: 'Stoning Jamrat al-Aqabah (7 Pebbles)',
    subtitleAr: 'منشأة الجمرات بمنى — الجمرة الكبرى فقط يوم العيد',
    subtitleEn: 'Jamarat Bridge — Grand Pillar Only on Eid Day',
    instructionAr:
      'يتوجه الحاج إلى جمرة العقبة الكبرى في منى، ويرميها بـ 7 حصيات متعاقبات مكبراً مع كل حصاة: «الله أكبر»، وتنقطع التلبية بأول حصاة.',
    instructionEn:
      'Head to the Grand Pillar (Jamrat al-Aqabah) and cast 7 pebbles one by one while proclaiming "Allahu Akbar".',
    recommendedLighting: 'day',
    idtiba: false,
    wearingRegularClothes: false,
    hairShort: type === 'tamattu',
    jamaratPillars: ['aqabah'],
    interactiveAction: 'throw-jamarat',
    durationSec: 21,
    duas: [MASHAR_SUPPLICATIONS.jamarat[0]],
  });

  // نحر الهدي: إلزامي في التمتع والقِران فقط، ويُتخطى تلقائياً في الإفراد
  if (type === 'tamattu' || type === 'qiran') {
    steps.push({
      id: 'p5-hady-sacrifice',
      phase: 5,
      hijriDateAr: '10 ذو الحجة — يوم النحر',
      hijriDateEn: '10 Dhul-Hijjah — Day of Sacrifice',
      site: 'mina',
      ritualKind: 'hady_sacrifice',
      titleAr: 'نحر الهدي (واجب التمتع والقِران)',
      titleEn: 'Offering the Hady Sacrifice',
      subtitleAr:
        type === 'tamattu'
          ? 'خطوة إلزامية في حج التمتع'
          : 'خطوة إلزامية في حج القِران',
      subtitleEn:
        type === 'tamattu'
          ? 'Mandatory in Tamattu‘ (Skipped in Ifrad)'
          : 'Mandatory in Qiran (Skipped in Ifrad)',
      instructionAr:
        'يتوجه المتمتع والقارن إلى مبنى «مشروع المملكة للإفادة من الهدي والأضاحي» يوم النحر لتأكيد نحر الهدي بشكل منظم شكراً لله على الجمع بين النسكين؛ أما المفرد فلا هدي عليه.',
      instructionEn:
        'Tamattu‘ and Qiran pilgrims confirm their obligatory Hady sacrifice through the organized Saudi Adahi Project building on Eid day (omitted in Ifrad).',
      recommendedLighting: 'day',
      idtiba: false,
      wearingRegularClothes: false,
      hairShort: type === 'tamattu',
      interactiveAction: 'offer-hady',
      durationSec: 14,
      duas: [MASHAR_SUPPLICATIONS.mina[1]],
    });
  }

  steps.push({
    id: 'p5-halq-tahallul',
    phase: 5,
    hijriDateAr: '10 ذو الحجة — يوم النحر',
    hijriDateEn: '10 Dhul-Hijjah — Day of Eid',
    site: 'mina',
    ritualKind: 'halq_tahallul_asghar',
    titleAr: 'الحلق أو التقصير (التحلل الأصغر)',
    titleEn: 'Shaving/Trimming Hair (Minor Tahallul)',
    subtitleAr: 'محل الحلاقة في منى · التحلل الأصغر والانتقال للثياب المعتادة',
    subtitleEn: 'Mina Barber Shop · Minor Tahallul & Everyday Modest Attire',
    instructionAr:
      'يتوجه الحاج في مشعر منى إلى محل الحلاقة فيحلق رأسه أو يقصره (الحلق أفضل)، أما المرأة فتقصّر قدر أنملة (نحو ١–٢ سم) في مكان ساتر بعيداً عن محال الرجال؛ وبذلك يحصل التحلل الأصغر وتلبس الشخصية الذكورية الثوب والملابس العادية المحتشمة.',
    instructionEn:
      'In Mina, men enter the barber shop to shave or trim their hair (shaving is preferable), while women trim a fingertip length (~1–2 cm) in a quiet, private place away from men’s barber shops—achieving Minor Tahallul and transitioning into modest regular attire (Thobe).',
    recommendedLighting: 'day',
    idtiba: false,
    wearingRegularClothes: true,
    hairShort: true,
    durationSec: 22,
    duas: [MASHAR_SUPPLICATIONS.mina[1]],
  });

  steps.push(
    {
      id: 'p5-tawaf-ifadah',
      phase: 5,
      hijriDateAr: '10 ذو الحجة — يوم النحر',
      hijriDateEn: '10 Dhul-Hijjah — Day of Eid',
      site: 'haram',
      ritualKind: 'haram_tawaf_ifadah',
      titleAr: 'طواف الإفاضة (7 أشواط بدون اضطباع)',
      titleEn: 'Tawaf al-Ifadah (7 Circuits, No Idtiba‘)',
      subtitleAr: 'المسجد الحرام — ركن الحج الأعظم بعد عرفة',
      subtitleEn: 'Masjid al-Haram — Essential Pillar of Hajj',
      instructionAr:
        'يعود الحاج إلى المسجد الحرام ويدخل عبر باب الملك عبدالعزيز ليطوف طواف الإفاضة 7 أشواط حول الكعبة المشرفة بالملابس العادية المحتشمة (دون اضطباع).',
      instructionEn:
        'Return to Masjid al-Haram via King Abdulaziz Gate for 7 circuits of Tawaf al-Ifadah around the Kaaba in regular modest attire (no Idtiba‘).',
      recommendedLighting: 'day',
      idtiba: false,
      wearingRegularClothes: true,
      hairShort: true,
      durationSec: 145,
      duas: [MASHAR_SUPPLICATIONS.haram[1]],
    },
    {
      id: 'p5-maqam-ifadah',
      phase: 5,
      hijriDateAr: '10 ذو الحجة — يوم النحر',
      hijriDateEn: '10 Dhul-Hijjah — Day of Eid',
      site: 'haram',
      ritualKind: 'haram_maqam',
      titleAr: 'صلاة ركعتين خلف مقام إبراهيم',
      titleEn: 'Praying Two Rak‘ahs Behind Maqam Ibrahim',
      subtitleAr: 'المسجد الحرام — بعد طواف الإفاضة',
      subtitleEn: 'Masjid al-Haram — After Tawaf al-Ifadah',
      instructionAr:
        'بعد إتمام طواف الإفاضة يتجه الحاج خلف مقام إبراهيم عليه السلام ويصلي ركعتي الطواف.',
      instructionEn:
        'After completing Tawaf al-Ifadah, step behind Maqam Ibrahim and pray two Rak‘ahs.',
      recommendedLighting: 'day',
      idtiba: false,
      wearingRegularClothes: true,
      hairShort: true,
      durationSec: 34,
      duas: [MASHAR_SUPPLICATIONS.haram[3]],
    },
    {
      id: 'p5-zamzam-ifadah',
      phase: 5,
      hijriDateAr: '10 ذو الحجة — يوم النحر',
      hijriDateEn: '10 Dhul-Hijjah — Day of Eid',
      site: 'haram',
      ritualKind: 'haram_zamzam',
      titleAr: 'الشرب من ماء زمزم والدعاء',
      titleEn: 'Drinking Zamzam Water & Supplicating',
      subtitleAr: 'المسجد الحرام — سبيل ماء زمزم',
      subtitleEn: 'Masjid al-Haram — Zamzam Station',
      instructionAr:
        'بعد صلاة الركعتين خلف المقام يشرب الحاج من ماء زمزم ويدعو الله بالقبول والبركة.',
      instructionEn:
        'After the two Rak‘ahs behind Maqam Ibrahim, drink blessed Zamzam water and supplicate to Allah.',
      recommendedLighting: 'day',
      idtiba: false,
      wearingRegularClothes: true,
      hairShort: true,
      durationSec: 14,
      duas: [MASHAR_SUPPLICATIONS.haram[4]],
    }
  );

  if (type === 'tamattu' || !qiranIfradAdvancedSai) {
    steps.push(
      {
        id: 'p5-safa-hajj',
        phase: 5,
        hijriDateAr: '10 ذو الحجة — يوم النحر',
        hijriDateEn: '10 Dhul-Hijjah — Day of Eid',
        site: 'haram',
        ritualKind: 'haram_safa_approach',
        titleAr: 'التوجه إلى الصفا والصعود عليه',
        titleEn: 'Heading to & Ascending Mount Safa',
        subtitleAr: 'المسعى — التوجه نحو جبل الصفا',
        subtitleEn: 'Al-Mas‘a — Approaching Mount Safa',
        instructionAr:
          'يتجه الحاج من ماء زمزم نحو جبل الصفا قارئاً آية السعي ويرقى على الصفا مستقبلاً الكعبة تمهيداً لبدء سعي الحج.',
        instructionEn:
          'Walk from Zamzam toward Mount Safa and ascend onto Safa facing the Kaaba to begin Hajj Sa‘i.',
        recommendedLighting: 'day',
        idtiba: false,
        wearingRegularClothes: true,
        hairShort: true,
        durationSec: 8,
        duas: [MASHAR_SUPPLICATIONS.haram[2]],
      },
      {
        id: 'p5-sai-hajj',
        phase: 5,
        hijriDateAr: '10 ذو الحجة — يوم النحر',
        hijriDateEn: '10 Dhul-Hijjah — Day of Eid',
        site: 'haram',
        ritualKind: 'haram_sai',
        titleAr: 'سعي الحج بين الصفا والمروة (7 أشواط)',
        titleEn: 'Sa‘i of Hajj (7 Laps)',
        subtitleAr:
          type === 'tamattu'
            ? 'السعي الثاني الواجب على المتمتع'
            : 'سعي الحج بعد طواف الإفاضة',
        subtitleEn:
          type === 'tamattu'
            ? 'Second Obligatory Sa‘i for Tamattu‘'
            : 'Hajj Sa‘i following Tawaf al-Ifadah',
        instructionAr:
          'يرفع الحاج يديه على جبل الصفا مستقبلاً الكعبة للدعاء ثلاث مرات، ثم يسعى 7 أشواط بين الصفا والمروة بالملابس العادية المحتشمة لإتمام سعي الحج والتحلل الأكبر بالكامل.',
        instructionEn:
          'Raise your hands atop Mount Safa facing the Kaaba for Dua (3x), then complete 7 laps between Safa and Marwah in modest regular attire for Hajj Sa‘i and Major Tahallul.',
        recommendedLighting: 'day',
        idtiba: false,
        wearingRegularClothes: true,
        hairShort: true,
        durationSec: 156,
        duas: [MASHAR_SUPPLICATIONS.haram[2]],
      }
    );
  }

  // =========================================================================
  // PHASE 6: أيام التشريق - 11، 12، 13 ذو الحجة
  // =========================================================================
  steps.push(
    {
      id: 'p6-day11-jamarat',
      phase: 6,
      hijriDateAr: '11 ذو الحجة — أول أيام التشريق',
      hijriDateEn: '11 Dhul-Hijjah — 1st Day of Tashreeq',
      site: 'jamarat',
      ritualKind: 'jamarat_three',
      titleAr: 'رمي الجمرات الثلاث بالترتيب (11 ذو الحجة)',
      titleEn: 'Stoning All 3 Jamarat in Order (11th)',
      subtitleAr: 'الصغرى (7) + دعاء ← الوسطى (7) + دعاء ← الكبرى (7)',
      subtitleEn: 'Small (7)+Dua → Middle (7)+Dua → Aqabah (7)',
      instructionAr:
        'بعد الزوال تُرمى الجمرة الصغرى بـ 7 حصيات ثم يُدعى طويلاً مستقبل القبلة، ثم الوسطى بـ 7 حصيات ثم الدعاء، ثم جمرة العقبة الكبرى بـ 7 حصيات والانصراف دون دعاء بعدها.',
      instructionEn:
        'After Dhuhr, stone Jamrat al-Sughra (7 pebbles + long Dua facing Qiblah), then al-Wusta (7 pebbles + Dua), then al-Aqabah (7 pebbles, depart without stopping).',
      recommendedLighting: 'day',
      idtiba: false,
      wearingRegularClothes: true,
      hairShort: true,
      jamaratPillars: ['sughra', 'wusta', 'aqabah'],
      interactiveAction: 'throw-jamarat',
      durationSec: 57,
      duas: MASHAR_SUPPLICATIONS.jamarat,
    },
    {
      id: 'p6-day12-jamarat',
      phase: 6,
      hijriDateAr: '12 ذو الحجة — ثاني أيام التشريق',
      hijriDateEn: '12 Dhul-Hijjah — 2nd Day of Tashreeq',
      site: 'jamarat',
      ritualKind: 'jamarat_three',
      titleAr: 'رمي الجمرات الثلاث بالترتيب (12 ذو الحجة)',
      titleEn: 'Stoning All 3 Jamarat in Order (12th)',
      subtitleAr: 'يجوز التعجل بعد الرمي قبل غروب الشمس',
      subtitleEn: 'Small → Middle → Aqabah (Early Departure Allowed)',
      instructionAr:
        'في اليوم الثاني عشر تُرمى الجمرات الثلاث بالترتيب ذاته (الصغرى + دعاء ← الوسطى + دعاء ← الكبرى والانصراف مباشرة)، ومن أراد التعجل في يومين خرج من منى قبل غروب الشمس.',
      instructionEn:
        'On 12 Dhul-Hijjah repeat stoning all 3 pillars in exact order (Sughra + Dua, Wusta + Dua, Aqabah & depart); those hastening leave Mina before sunset.',
      recommendedLighting: 'sunset',
      idtiba: false,
      wearingRegularClothes: true,
      hairShort: true,
      jamaratPillars: ['sughra', 'wusta', 'aqabah'],
      interactiveAction: 'throw-jamarat',
      durationSec: 57,
      duas: MASHAR_SUPPLICATIONS.jamarat,
    },
    {
      id: 'p6-day13-mina',
      phase: 6,
      hijriDateAr: '13 ذو الحجة — ثالث أيام التشريق (للمتأخر)',
      hijriDateEn: '13 Dhul-Hijjah — 3rd Day of Tashreeq',
      site: 'jamarat',
      ritualKind: 'jamarat_three',
      titleAr: 'المبيت والرمي في اليوم الثالث عشر (لغير المتعجل)',
      titleEn: '13th Dhul-Hijjah Stoning (For Those Staying)',
      subtitleAr: 'فمن تأخر فلا إثم عليه لمن اتقى',
      subtitleEn: 'Small → Middle → Aqabah Before Leaving Mina',
      instructionAr:
        'من لم يتعجل يبيت في منى ليلة الثالث عشر ويرمي الجمرات الثلاث بعد الزوال بالترتيب: الصغرى + الدعاء، ثم الوسطى + الدعاء، ثم الكبرى والانصراف مباشرة.',
      instructionEn:
        'Pilgrims remaining in Mina for the 13th stone all three pillars in sequence after Dhuhr (Sughra + Dua, Wusta + Dua, Aqabah & depart).',
      recommendedLighting: 'day',
      idtiba: false,
      wearingRegularClothes: true,
      hairShort: true,
      jamaratPillars: ['sughra', 'wusta', 'aqabah'],
      interactiveAction: 'throw-jamarat',
      durationSec: 57,
      duas: MASHAR_SUPPLICATIONS.jamarat,
    }
  );

  // =========================================================================
  // PHASE 7: الختام - طواف الوداع
  // =========================================================================
  steps.push(
    {
      id: 'p7-tawaf-wada',
      phase: 7,
      hijriDateAr: 'الختام — قبل مغادرة مكة',
      hijriDateEn: 'Farewell — Before Leaving Makkah',
      site: 'haram',
      ritualKind: 'haram_tawaf_wada',
      titleAr: 'طواف الوداع (7 أشواط)',
      titleEn: 'Tawaf al-Wada‘ (7 Circuits)',
      subtitleAr: 'المسجد الحرام — آخر العهد بالبيت الحرام',
      subtitleEn: 'Masjid al-Haram — Farewell Tawaf',
      instructionAr:
        'يختتم الحاج مناسكه بدخول المسجد الحرام لطواف الوداع 7 أشواط حول الكعبة المشرفة بملابسه العادية (دون اضطباع ودون سعي)، ويدعو الله بقبول الحج.',
      instructionEn:
        'Enter Masjid al-Haram for 7 circuits of Farewell Tawaf around the Kaaba in regular clothes (no Idtiba‘, no Sa‘i), praying for an accepted Hajj.',
      recommendedLighting: 'night',
      idtiba: false,
      wearingRegularClothes: true,
      hairShort: true,
      durationSec: 120,
      duas: [MASHAR_SUPPLICATIONS.haram[1], MASHAR_SUPPLICATIONS.mina[1]],
    },
    {
      id: 'p7-maqam-wada',
      phase: 7,
      hijriDateAr: 'الختام — قبل مغادرة مكة',
      hijriDateEn: 'Farewell — Before Leaving Makkah',
      site: 'haram',
      ritualKind: 'haram_maqam',
      titleAr: 'صلاة ركعتين خلف مقام إبراهيم',
      titleEn: 'Praying Two Rak‘ahs Behind Maqam Ibrahim',
      subtitleAr: 'المسجد الحرام — بعد طواف الوداع',
      subtitleEn: 'Masjid al-Haram — After Farewell Tawaf',
      instructionAr:
        'بعد إتمام طواف الوداع يصلي الحاج ركعتين خلف مقام إبراهيم عليه السلام شاكراً لله على إتمام النسك.',
      instructionEn:
        'After completing Farewell Tawaf, pray two Rak‘ahs behind Maqam Ibrahim in gratitude to Allah.',
      recommendedLighting: 'night',
      idtiba: false,
      wearingRegularClothes: true,
      hairShort: true,
      durationSec: 34,
      duas: [MASHAR_SUPPLICATIONS.haram[3]],
    },
    {
      id: 'p7-zamzam-wada',
      phase: 7,
      hijriDateAr: 'الختام — قبل مغادرة مكة',
      hijriDateEn: 'Farewell — Before Leaving Makkah',
      site: 'haram',
      ritualKind: 'haram_zamzam',
      titleAr: 'الشرب من ماء زمزم وختام مناسك الحج',
      titleEn: 'Drinking Zamzam & Completion of Hajj',
      subtitleAr: 'المسجد الحرام — آخر العهد بماء زمزم والبيت الحرام',
      subtitleEn: 'Masjid al-Haram — Zamzam & Farewell Dua',
      instructionAr:
        'يختتم الحاج رحلته المباركة بالشرب من ماء زمزم والدعاء بالقبول والعودة المغفورة قبل مغادرة مكة المكرمة.',
      instructionEn:
        'Conclude your blessed journey by drinking Zamzam water and supplicating for an accepted Hajj and safe return before departing Makkah.',
      recommendedLighting: 'night',
      idtiba: false,
      wearingRegularClothes: true,
      hairShort: true,
      durationSec: 14,
      duas: [MASHAR_SUPPLICATIONS.haram[4], MASHAR_SUPPLICATIONS.mina[1]],
    }
  );

  return steps;
}
