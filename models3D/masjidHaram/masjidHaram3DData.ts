export type HaramGateDirection = 'south' | 'east' | 'north' | 'west' | 'expansion';

export interface HaramGateInfo {
  id: string;
  number: string;
  nameAr: string;
  nameEn: string;
  direction: HaramGateDirection;
  isMajor?: boolean;
  /** World coordinates right at the doorway threshold */
  position: [number, number, number];
  /** World coordinates just outside the gate facing inward */
  exteriorCamera: [number, number, number];
  /** World coordinates inside the mosque along the entry axis */
  interiorWalkPoint: [number, number, number];
  /** Whether the gate leads primarily toward Mas'a or directly to Mataf */
  leadsTo: 'mataf' | 'masa' | 'expansion';
  descriptionAr: string;
  descriptionEn: string;
}

export interface HaramLandmarkInfo {
  id: string;
  nameAr: string;
  nameEn: string;
  subtitleAr: string;
  subtitleEn: string;
  position: [number, number, number];
  cameraOffset: [number, number, number];
  targetOffset: [number, number, number];
  descriptionAr: string;
  descriptionEn: string;
  infoSectionsAr?: Array<{ label: string; text: string }>;
  infoSectionsEn?: Array<{ label: string; text: string }>;
  ritualNoteAr?: string;
  ritualNoteEn?: string;
}

/**
 * Spatial coordinate convention (Kaaba centered at [0, 0, 0]):
 * -Z = North (الشام / باب الفتح / التوسعة الثالثة)
 * +Z = South (اليمن / أجياد / باب الملك عبدالعزيز / الصفا)
 * +X = East (المسعى / باب السلام / باب الكعبة / الحجر الأسود)
 * -X = West (جبل عمر / باب الملك فهد / باب العمرة)
 */
export const HARAM_DIMENSIONS = {
  kaabaWidth: 6.2,    // X dimension (~11.03m scaled)
  kaabaDepth: 7.2,    // Z dimension (~12.86m scaled)
  kaabaHeight: 7.5,   // Y dimension (~13.1m scaled)
  maqamX: 9.35,       // Opposite Bab al-Kaaba on East side (~10.5-11m real scale from Kaaba wall)
  maqamZ: -0.95,      // Aligned with Bab al-Kaaba / Sitara center
  matafInnerRadius: 24,
  matafOuterRadius: 42,
  riwaqInnerRadius: 43,
  riwaqOuterRadius: 62,
  riwaqHeight: 11.5,
  outerPlazaHalfW: 118,
  outerPlazaHalfD: 145,
  masaX: 73.4,        // East side corridor center X (West wall anchored at x=59.4, East wall at x=87.4)
  masaWidth: 26.8,    // Widened corridor width (~2x pedestrian walkway span on both sides)
  safaZ: 70,          // South end of Mas'a (extended corridor)
  marwahZ: -70,       // North end of Mas'a (extended corridor)
  expansionNorthZ: -88,
  expansionDepth: 48,
  expansionWidth: 118,
};

export type SurroundingLandmarkSide = 'south' | 'west' | 'east' | 'north';

export interface MakkahSurroundingLandmarkSpec {
  id: string;
  side: SurroundingLandmarkSide;
  nameAr: string;
  nameEn: string;
  centerX: number;
  centerZ: number;
  peakY: number;
  labelY: number;
  aabb: { minX: number; maxX: number; minZ: number; maxZ: number };
}

/**
 * Exact geographical coordinates & dimensions for the 7 real-world Makkah landmark
 * complexes surrounding Masjid al-Haram (with the Northern Al-Shamiyah front kept open),
 * separated from the marble plaza by perimeter avenues outside X=[-117..129], Z=[-188..134].
 */
export const MAKKAH_SURROUNDING_LANDMARKS: MakkahSurroundingLandmarkSpec[] = [
  // South & Southeast Side (facing King Abdulaziz Gate & Bab Ajyad, +Z)
  {
    id: 'clock-tower',
    side: 'south',
    nameAr: 'أبراج الساعة (وقف الملك عبدالعزيز)',
    nameEn: 'Makkah Royal Clock Tower',
    centerX: -10,
    centerZ: 186,
    peakY: 260,
    labelY: 274,
    aabb: { minX: -94, maxX: 74, minZ: 159, maxZ: 213 },
  },
  {
    id: 'al-safwah',
    side: 'south',
    nameAr: 'أبراج الصفوة',
    nameEn: 'Al-Safwah Towers',
    centerX: 120,
    centerZ: 194,
    peakY: 122,
    labelY: 136,
    aabb: { minX: 79, maxX: 161, minZ: 162, maxZ: 226 },
  },
  // West & Southwest Side (facing King Fahd Gate & Bab Al-Umrah, -X)
  {
    id: 'makkah-hotel',
    side: 'west',
    nameAr: 'فندق وأبراج شركة مكة',
    nameEn: 'Makkah Hotel & Towers',
    centerX: -167,
    centerZ: 82,
    peakY: 106,
    labelY: 120,
    aabb: { minX: -191, maxX: -142, minZ: 42, maxZ: 122 },
  },
  {
    id: 'dar-al-tawhid',
    side: 'west',
    nameAr: 'فندق دار التوحيد إنتركونتيننتال',
    nameEn: 'Dar Al Tawhid Intercontinental',
    centerX: -160,
    centerZ: 4,
    peakY: 66,
    labelY: 79,
    aabb: { minX: -179, maxX: -141, minZ: -31, maxZ: 39 },
  },
  {
    id: 'jabal-omar',
    side: 'west',
    nameAr: 'أبراج جبل عمر',
    nameEn: 'Jabal Omar Towers',
    centerX: -230,
    centerZ: 24,
    peakY: 153,
    labelY: 168,
    aabb: { minX: -266, maxX: -194, minZ: -56, maxZ: 104 },
  },
  // North & Northwest Side (facing 3rd Saudi Expansion, Northern Plaza & King Abdullah Gate)
  {
    id: 'anjum-makkah',
    side: 'north',
    nameAr: 'فندق أنجم مكة (جبل الكعبة)',
    nameEn: 'Anjum Hotel Makkah (Jabal Al-Kaaba)',
    centerX: -198,
    centerZ: -154,
    peakY: 88,
    labelY: 102,
    aabb: { minX: -236, maxX: -160, minZ: -192, maxZ: -116 },
  },
  {
    id: 'ghazza-towers',
    side: 'north',
    nameAr: 'فنادق وأبراج الغزة',
    nameEn: 'Al-Ghazza Hotels & Towers',
    centerX: -10,
    centerZ: -218,
    peakY: 102,
    labelY: 116,
    aabb: { minX: -50, maxX: 30, minZ: -239, maxZ: -197 },
  },
  {
    id: 'makkah-library',
    side: 'east',
    nameAr: 'مكتبة مكة المكرمة',
    nameEn: 'Makkah Al-Mukarramah Library',
    centerX: 166,
    centerZ: -12,
    peakY: 8.5,
    labelY: 13.5,
    aabb: { minX: 151, maxX: 181, minZ: -21.5, maxZ: -2.5 },
  },
];

export const HARAM_LANDMARKS: HaramLandmarkInfo[] = [
  {
    id: 'exterior-overview',
    nameAr: 'المسجد الحرام من الخارج',
    nameEn: 'Masjid al-Haram Exterior',
    subtitleAr: 'نظرة شاملة على الحرم والأبراج والمآذن والأبواب',
    subtitleEn: 'Full aerial view of the Sanctuary, landmarks, minarets & gates',
    position: [0, 6, 0],
    cameraOffset: [-168, 122, 186],
    targetOffset: [0, 10, 6],
    descriptionAr:
      'منظر خارجي شامل للمسجد الحرام يظهر فيه صحن المطاف، الأروقة التاريخية، المسعى شرقاً، التوسعة السعودية الثالثة شمالاً، محاطاً بأبراج الساعة والصفوة جنوباً، وشركة مكة ودار التوحيد وجبل عمر غرباً، وأنجم مكة في الزاوية الشمالية الغربية، وفنادق وأبراج الغزة في الجهة الشمالية خلف التوسعة والساحة الشمالية مقابلة لأبراج الساعة.',
    descriptionEn:
      'Complete exterior view of Masjid al-Haram showing the Mataf, arched Riwaq colonnades, Al-Mas\'a to the east, and the 3rd Saudi Expansion to the north, framed by the Clock Tower & Al-Safwah to the south, Makkah Hotel, Dar Al Tawhid & Jabal Omar to the west, Anjum Makkah in the northwest corner, and Al-Ghazza Towers on the north side behind the northern expansion directly opposite the Clock Tower.',
  },
  {
    id: 'kaaba',
    nameAr: 'الكعبة المشرفة',
    nameEn: 'The Holy Kaaba',
    subtitleAr: 'قبلة المسلمين في قلب صحن المطاف',
    subtitleEn: 'Qiblah of Muslims at the heart of the Mataf',
    position: [0, 4.5, 0],
    cameraOffset: [21, 14, 22],
    targetOffset: [0, 3.8, 0],
    descriptionAr:
      'بيت الله الحرام وقبلة المسلمين، يبلغ ارتفاعها نحو 13.1 متراً وتكسوها الكسوة السوداء المطرزة بالحزام الذهبي، وبابها في الجهة الشرقية.',
    descriptionEn:
      'The Sacred House of Allah and Qiblah of Muslims, standing ~13.1m high, draped in the black Kiswah with the golden Hizam belt, with its door on the eastern wall.',
    ritualNoteAr: 'الطواف سبعة أشواط عكس عقارب الساعة بحيث تكون الكعبة عن يسار الطائف.',
    ritualNoteEn: 'Tawaf is performed in 7 counter-clockwise circuits with the Kaaba on your left.',
  },
  {
    id: 'black-stone',
    nameAr: 'الحجر الأسود',
    nameEn: 'The Black Stone (Al-Hajar Al-Aswad)',
    subtitleAr: 'الركن الجنوبي الشرقي — نقطة بداية ونهاية الطواف',
    subtitleEn: 'Southeastern corner — Start & end point of Tawaf',
    position: [3.25, 1.8, 3.7],
    cameraOffset: [13, 6.5, 14],
    targetOffset: [3.1, 2.2, 3.6],
    descriptionAr:
      'يقع في الركن الجنوبي الشرقي للكعبة المشرفة، ومنه يبدأ كل شوط من أشواط الطواف السبعة وإليه ينتهي، محاذياً للخط الإرشادي في صحن المطاف.',
    descriptionEn:
      'Set into the southeastern corner of the Kaaba. Every Tawaf circuit begins and ends aligned with the Black Stone and the green guidance line.',
    ritualNoteAr: 'استلمه وقبّله إن تيسّر دون إيذاء، وإلا فأشر إليه بيدك اليمنى قائلاً: «الله أكبر».',
    ritualNoteEn: 'Kiss or touch it if easy without crowding; otherwise point to it saying "Allahu Akbar".',
  },
  {
    id: 'multazam-door',
    nameAr: 'باب الكعبة والملتزم',
    nameEn: 'Kaaba Door & Al-Multazam',
    subtitleAr: 'الجهة الشرقية بين الحجر الأسود والباب',
    subtitleEn: 'Eastern facade between Black Stone and the Door',
    position: [3.3, 2.8, 1.3],
    cameraOffset: [15, 7, 4],
    targetOffset: [3.1, 3.2, 0.8],
    descriptionAr:
      'الملتزم هو المسافة التي بين الحجر الأسود وباب الكعبة الشريف في الجدار الشرقي، وهو من مواطن إجابة الدعاء.',
    descriptionEn:
      'Al-Multazam is the eastern wall area between the Black Stone and the Kaaba Door, a blessed place for earnest supplication.',
  },
  {
    id: 'hijr-ismail',
    nameAr: 'حِجر إسماعيل (الحطيم)',
    nameEn: 'Hijr Ismail (Al-Hatim)',
    subtitleAr: 'الجدار المقوّس شمال غرب الكعبة',
    subtitleEn: 'Semicircular wall on the northwestern side',
    position: [0, 1.5, -7.2],
    cameraOffset: [-12, 8, -17],
    targetOffset: [0, 1.5, -6.5],
    descriptionAr:
      'الحائط النصف دائري الواقع في الجهة الشمالية الغربية للكعبة المشرفة، وجزء منه من أصل بناء البيت، لذا يجب الطواف من خارجه لا من داخله.',
    descriptionEn:
      'The semicircular marble enclosure on the northwest side of the Kaaba. Part of it lies within the original Kaaba foundation, so Tawaf must go around its exterior.',
    ritualNoteAr: 'لا يصح الشوط إذا دخل الطائف داخل الحجر أثناء الطواف.',
    ritualNoteEn: 'A circuit is invalid if walked inside Hijr Ismail during Tawaf.',
  },
  {
    id: 'yemeni-corner',
    nameAr: 'الركن اليماني',
    nameEn: 'The Yemeni Corner (Al-Rukn Al-Yamani)',
    subtitleAr: 'الركن الجنوبي الغربي للكعبة المشرفة',
    subtitleEn: 'Southwestern corner of the Kaaba',
    position: [-3.25, 1.8, 3.7],
    cameraOffset: [-14, 6.5, 14],
    targetOffset: [-3.1, 2.2, 3.6],
    descriptionAr:
      'الركن الجنوبي الغربي للكعبة، ويُسن استلامه باليد اليمنى في كل شوط إن تيسر دون تقبيل أو إشارة، وبينَه وبين الحجر الأسود يُقال الدعاء المأثور.',
    descriptionEn:
      'The southwestern corner of the Kaaba. It is Sunnah to touch it with the right hand if accessible without kissing or pointing, reciting the Prophetic dua between it and the Black Stone.',
    ritualNoteAr: '﴿ رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ ﴾',
    ritualNoteEn: '"Our Lord, give us in this world good and in the Hereafter good and protect us from the punishment of the Fire."',
  },
  {
    id: 'maqam-ibrahim',
    nameAr: 'مقام إبراهيم عليه السلام',
    nameEn: 'Maqam Ibrahim',
    subtitleAr: 'المقصورة الذهبية شرق الكعبة المشرفة',
    subtitleEn: 'Golden shrine east of the Kaaba',
    position: [9.35, 1.75, -0.95],
    cameraOffset: [14.8, 3.8, 3.6],
    targetOffset: [9.35, 1.45, -0.95],
    descriptionAr:
      'الحجر الذي قام عليه نبي الله إبراهيم عليه السلام عند بناء الكعبة، ويقع في الجهة الشرقية في صحن المطاف داخل مقصورة زجاجية مذهّبة.',
    descriptionEn:
      'The stone upon which Prophet Ibrahim (AS) stood while building the Kaaba, housed in a golden-trimmed glass enclosure east of the Kaaba.',
    ritualNoteAr: 'بعد إتمام 7 أشواط طواف، يُصلّى خلفه ركعتا الطواف: ﴿ وَاتَّخِذُوا مِن مَّقَامِ إِبْرَاهِيمَ مُصَلًّى ﴾.',
    ritualNoteEn: 'Pray two rak\'ahs behind Maqam Ibrahim after completing 7 circuits of Tawaf.',
  },
  {
    id: 'zamzam',
    nameAr: 'موقع بئر زمزم',
    nameEn: 'Zamzam Well Area',
    subtitleAr: 'موقع بئر زمزم بالنسبة للكعبة المشرفة ومقام إبراهيم:',
    subtitleEn: 'Location relative to the Kaaba & Maqam Ibrahim:',
    position: [15.5, 0.8, 7.5],
    cameraOffset: [26, 9, 17],
    targetOffset: [15.5, 0.5, 7.5],
    descriptionAr: 'موقع بئر زمزم بالنسبة للكعبة المشرفة ومقام إبراهيم:',
    descriptionEn: 'Location of the Zamzam Well relative to the Kaaba & Maqam Ibrahim:',
    infoSectionsAr: [
      {
        label: 'البُعد عن الكعبة المشرفة:',
        text: 'شرق الكعبة بنحو 21 متراً، مقابل ما بين باب الكعبة والحجر الأسود.',
      },
      {
        label: 'البُعد عن مقام إبراهيم:',
        text: 'خلف المقام (شرقاً وجنوب شرق) بنحو 10–11 متراً؛ إذ يتوسط المقام بين الكعبة والبئر.',
      },
      {
        label: 'حالته الظاهرة حالياً:',
        text: 'مغطى بالكامل تحت رخام صحن المطاف دون بناء بارز لتوسعة الطواف، وتُضخ مياهه آلياً لمشارب ونوافير الحرم.',
      },
    ],
    infoSectionsEn: [
      {
        label: 'From the Kaaba:',
        text: '~21m east of the Kaaba, facing between the Kaaba Door and the Black Stone.',
      },
      {
        label: 'From Maqam Ibrahim:',
        text: '~10–11m behind it (east-southeast); Maqam Ibrahim sits midway between the Kaaba and the well.',
      },
      {
        label: 'Current Appearance:',
        text: 'Fully covered beneath the white marble Mataf floor to expand Tawaf space, with water pumped to Haram dispensers & fountains.',
      },
    ],
    ritualNoteAr: 'يُسن الشرب من ماء زمزم والتضلع منه بعد ركعتي الطواف مع الدعاء.',
    ritualNoteEn: 'It is Sunnah to drink Zamzam water to one\'s fill after the two Tawaf rak\'ahs.',
  },
  {
    id: 'mataf-interior',
    nameAr: 'صحن المطاف والأروقة من الداخل',
    nameEn: 'Mataf & Interior Colonnades',
    subtitleAr: 'منظور داخلي من داخل صحن الطواف',
    subtitleEn: 'Interior view from inside the Mataf courtyard',
    position: [0, 2.4, 30],
    cameraOffset: [-21, 5.4, 26],
    targetOffset: [0, 4.0, 0],
    descriptionAr:
      'صحن المطاف المفروش برخام ثاسوس الأبيض البارد، تحيط به الأروقة العباسية والعثمانية بأعمدتها وأقواسها وقبابها ومشربياتها المتصلة بأدوار التوسعة.',
    descriptionEn:
      'The open Mataf paved with cooling white Thassos marble, encircled by multi-level arched Riwaq colonnades, Mashrabiya facades, and Ottoman domes.',
  },
  {
    id: 'safa-marwah',
    nameAr: 'داخل المسعى (الصفا والمروة)',
    nameEn: 'Inside Al-Mas\'a (Safa & Marwah)',
    subtitleAr: 'الدخول إلى ممر السعي والميلين الأخضرين',
    subtitleEn: 'Interior corridor view with Green Lights & dual tracks',
    position: [73.4, 3.2, 0],
    cameraOffset: [73.4, 4.2, 52],
    targetOffset: [73.4, 3.2, -52],
    descriptionAr:
      'منظور داخلي واضح من قلب ممر المسعى يمتد بين جبل الصفا جنوباً وجبل المروة شمالاً، ويظهر فيه مسارا الذهاب والإياب والميلان الأخضران والثريات والأروقة العلوية.',
    descriptionEn:
      'Clear interior view from inside the Al-Mas\'a gallery between Mount Safa and Mount Marwah, showing the dual tracks, central lane, green-lit Harwalah arches, and upper balconies.',
    ritualNoteAr: 'يبدأ السعي من الصفا وينتهي بالمروة (من الصفا إلى المروة شوط، ومن المروة إلى الصفا شوط).',
    ritualNoteEn: 'Sa\'i starts at Safa and ends at Marwah (Safa to Marwah = 1 lap, Marwah to Safa = 1 lap).',
  },
  {
    id: 'safa-mount',
    nameAr: 'جبل الصفا (من الداخل)',
    nameEn: 'Mount Safa (Interior)',
    subtitleAr: 'منصة جبل الصفا وقبته وبداية السعي',
    subtitleEn: 'Inside Mount Safa gallery & rock outcrop',
    position: [73.4, 4.2, 70],
    cameraOffset: [73.4, 5.2, 52],
    targetOffset: [73.4, 3.6, 70],
    descriptionAr:
      'داخل مقصورة جبل الصفا في الطرف الجنوبي للمسعى؛ تظهر المنصة المرتفعة وصخور جبل الصفا المحاطة بالسياج الرخامي والقباب والمشكاة العلوية ومنها يبدأ السعي نحو المروة.',
    descriptionEn:
      'Inside the Mount Safa gallery at the southern end of Al-Mas\'a, showing the elevated platform, natural granite outcrop, marble viewing balustrade, and towering ribbed dome.',
    ritualNoteAr: 'يُرقى على الصفا وتُستقبل الكعبة ويُدعى الله قبل الانطلاق نحو المروة.',
    ritualNoteEn: 'Stand at Safa facing the Kaaba in supplication before heading north toward Marwah.',
  },
  {
    id: 'marwah-mount',
    nameAr: 'جبل المروة (من الداخل)',
    nameEn: 'Mount Marwah (Interior)',
    subtitleAr: 'منصة جبل المروة ونهاية السعي',
    subtitleEn: 'Inside Mount Marwah gallery & rock outcrop',
    position: [73.4, 4.2, -70],
    cameraOffset: [73.4, 5.2, -52],
    targetOffset: [73.4, 3.6, -70],
    descriptionAr:
      'داخل مقصورة جبل المروة في الطرف الشمالي للمسعى؛ تظهر المنصة المرتفعة وصخور المروة والمنحدر الرخامي وقبة المروة المضيئة حيث ينتهي الشوط السابع.',
    descriptionEn:
      'Inside the Mount Marwah gallery at the northern end of Al-Mas\'a, featuring the elevated Marwah rock outcrop, marble ramp, and grand dome where the 7th lap concludes.',
    ritualNoteAr: 'عند إتمام الشوط السابع على المروة يتحلل المعتمر بالحلق أو التقصير.',
    ritualNoteEn: 'Upon completing the 7th lap at Marwah, the pilgrim concludes Sa\'i with Tahallul.',
  },
  {
    id: 'king-abdullah-expansion',
    nameAr: 'التوسعة السعودية الثالثة (الشمالية)',
    nameEn: '3rd Saudi Expansion (North)',
    subtitleAr: 'ساحة وقباب التوسعة الكبرى وباب الملك عبدالله',
    subtitleEn: 'Grand Northern Expansion courtyard, domes & Gate 100',
    position: [0, 5, -104],
    cameraOffset: [52, 48, -168],
    targetOffset: [0, 5, -96],
    descriptionAr:
      'أكبر توسعة في تاريخ المسجد الحرام في الجهة الشمالية، وتتميز بقبابها المتحركة والثابتة ومآذنها الشاهقة وباب الملك عبدالله (رقم 100) في قلب الواجهة الشمالية.',
    descriptionEn:
      'The largest expansion in Masjid al-Haram\'s history on the northern side, featuring monumental domes, soaring minarets, and King Abdullah Gate (100).',
  },
  {
    id: 'clock-tower',
    nameAr: 'أبراج الساعة (وقف الملك عبدالعزيز)',
    nameEn: 'Makkah Royal Clock Tower',
    subtitleAr: 'الجهة الجنوبية — أمام باب الملك عبدالعزيز (1)',
    subtitleEn: 'South Side — Directly facing King Abdulaziz Gate (1)',
    position: [-10, 260, 186],
    cameraOffset: [-126, 152, -48],
    targetOffset: [-10, 122, 186],
    descriptionAr:
      'أبراج الساعة (وقف الملك عبدالعزيز) تقع جنوب المسجد الحرام مباشرة أمام ساحة وباب الملك عبدالعزيز (رقم 1)؛ تتميز ببدنها الرخامي المتدرج وواجهات الساعة المضيئة باللونين الأبيض والأخضر المزخرف بالذهبي والقمة التي يعلوها الهلال الذهبي.',
    descriptionEn:
      'The Makkah Royal Clock Tower complex (King Abdulaziz Endowment) sits directly south of the Sanctuary facing King Abdulaziz Gate (1), featuring stepped cream-marble towers, illuminated clock faces, and its towering emerald spire and golden crescent.',
  },
  {
    id: 'al-safwah',
    nameAr: 'أبراج الصفوة',
    nameEn: 'Al-Safwah Towers',
    subtitleAr: 'الجهة الجنوبية الشرقية (أجياد) — أمام باب الملك عبدالعزيز (1) وباب أجياد (5)',
    subtitleEn: 'Southeast Side (Ajyad) — Facing King Abdulaziz Gate (1) & Bab Ajyad (5)',
    position: [120, 122, 194],
    cameraOffset: [22, 82, 70],
    targetOffset: [120, 56, 194],
    descriptionAr:
      'مجمع أبراج الصفوة في الجهة الجنوبية الشرقية للمسجد الحرام (ناحية أجياد) شرق أبراج الساعة مباشرة، ويتألف من 5 أبراج وفنادق متلاصقة على صفّين (صف أمامي مباشر على الساحة وصف خلفي متصل به داخلياً) بواجهة موحدة من الحجر البيج الحجري والزجاج الداكن.',
    descriptionEn:
      'Al-Safwah Towers complex on the southeastern Ajyad side immediately east of the Clock Tower, composed of five interconnected hotel towers across a plaza-front row and an internally linked rear row sharing a unified stone-beige limestone and dark smoked-glass architectural identity.',
    infoSectionsAr: [
      {
        title: 'الصف الأمامي (المباشر لساحة الحرم)',
        items: [
          'فندق الصفوة البرج الأول — الصف الأمامي المباشر لساحة الحرم أمام بوابة الملك عبدالعزيز (واجهة بيج حجري وزجاج داكن).',
          'فندق الصفوة رويال أوركيد — الصف الأمامي المتصل بالساحة بجانب بوابة الملك عبدالعزيز (واجهة بيج حجري وزجاج داكن).',
          'فندق صفوة الغفران — الصف الأمامي المطل على ساحة الحرم مباشرة من جهة أجياد (واجهة بيج حجري وزجاج داكن).',
        ],
      },
      {
        title: 'الصف الخلفي (جهة أجياد — متصل داخلياً)',
        items: [
          'فندق رويال دار الإيمان — الصف الخلفي جهة أجياد خلف الأبراج الأمامية ومتصل بها داخلياً (واجهة بيج حجري وزجاج داكن).',
          'فندق الصفوة البرج الثالث — الصف الخلفي جهة أجياد وجبل الكعبة خلف الأبراج المواجهة (واجهة بيج حجري وزجاج داكن).',
        ],
      },
    ],
    infoSectionsEn: [
      {
        title: 'Front Row (Directly Facing the Haram Plaza)',
        items: [
          'Al-Safwah Tower 1 — Front row directly facing the plaza opposite King Abdulaziz Gate (unified stone-beige & dark glass facade).',
          'Al-Safwah Royale Orchid — Front row connected directly to the plaza beside King Abdulaziz Gate (unified stone-beige & dark glass facade).',
          'Al-Safwah Al-Ghufran — Front row overlooking the Haram plaza from the Ajyad side (unified stone-beige & dark glass facade).',
        ],
      },
      {
        title: 'Rear Row (Ajyad Side — Internally Connected)',
        items: [
          'Royal Dar Al Eiman — Rear row on the Ajyad side behind the front towers and internally connected to them (unified stone-beige & dark glass facade).',
          'Al-Safwah Tower 3 — Rear row on the Ajyad side behind the front-facing towers (unified stone-beige & dark glass facade).',
        ],
      },
    ],
  },
  {
    id: 'makkah-hotel',
    nameAr: 'فندق وأبراج شركة مكة',
    nameEn: 'Makkah Hotel & Towers',
    subtitleAr: 'الجهة الجنوبية الغربية — أمام باب الملك فهد (79)',
    subtitleEn: 'Southwest Side — Facing King Fahd Gate (79)',
    position: [-167, 106, 82],
    cameraOffset: [-48, 76, 114],
    targetOffset: [-167, 50, 82],
    descriptionAr:
      'يتكون مجمع فندق وأبراج شركة مكة في الجهة الجنوبية الغربية مقابل باب الملك فهد (79) من 6 أبراج متصلة على هيئة فناء مفتوح نحو الساحة تعلو قاعدة تجارية ضخمة ومصلى كبيراً، بارتفاع يتراوح بين 26 و31 طابقاً وبتصميم إسلامي وحجازي يجمع بين واجهات الرخام البيج الفاتح والكريمي والزجاج العاكس البني الداكن والبرونزي مع بروزات الرواشين الذهبية الهادئة والأقواس الطولية والتيجان الزخرفية.',
    descriptionEn:
      'Makkah Hotel & Towers facing King Fahd Gate (79) on the southwestern side comprises 6 interconnected towers arranged around a grand open courtyard above a commercial podium and large prayer hall (26–31 floors), featuring Hijazi-Islamic arched galleries, sandy-beige and cream marble cladding, reflective dark brown/bronze glass, projecting golden-bronze Rawashin bays, and ornamental crowns.',
    infoSectionsAr: [
      {
        title: 'التكوين المعماري (6 أبراج متصلة)',
        items: [
          '6 أبراج متصلة على قاعدة تجارية مشتركة ومصلى كبير تتوسطها ساحة متدرجة بسلالم متحركة نحو الحرم.',
          'ترتفع الأبراج من 26 إلى 31 طابقاً بتصميم إسلامي وحجازي ذي أقواس طولية وبروزات رواشين وتيجان زخرفية في القمم.',
        ],
      },
      {
        title: 'الألوان والخامات',
        items: [
          'تغلب ألوان البيج الرملي الفاتح والكريمي على واجهات الرخام والحجر المنسجمة مع عمارة الحرم، مع لمسات الذهبي الهادئ.',
          'تتخلل الواجهات نوافذ زجاجية عاكسة باللون البني الداكن والبرونزي.',
        ],
      },
    ],
    infoSectionsEn: [
      {
        title: 'Architectural Composition (6 Connected Towers)',
        items: [
          'Six interconnected towers rising above a vast shared shopping podium, prayer hall, and central stepped escalator atrium.',
          'Spans 26 to 31 floors with Hijazi-Islamic pointed arches, projecting Rawashin bays, and decorative rooftop crowns.',
        ],
      },
      {
        title: 'Palette & Finishes',
        items: [
          'Light sandy-beige and cream marble stone facades paired with muted quiet-gold accents harmonizing with the Haram.',
          'Reflective dark brown and bronze curtain glazing throughout the towers and arched Musalla galleries.',
        ],
      },
    ],
  },
  {
    id: 'dar-al-tawhid',
    nameAr: 'فندق دار التوحيد إنتركونتيننتال',
    nameEn: 'Dar Al Tawhid Intercontinental',
    subtitleAr: 'الجهة الغربية (الصف الأول) — أمام باب الملك فهد (79) وباب العمرة (62)',
    subtitleEn: 'West Side (First Row) — Facing King Fahd Gate (79) & Bab Al-Umrah (62)',
    position: [-160, 66, 4],
    cameraOffset: [-48, 52, 22],
    targetOffset: [-160, 32, 4],
    descriptionAr:
      'فندق دار التوحيد إنتركونتيننتال في الصف الأول بالجهة الغربية مباشرة أمام باب الملك فهد (79) وباب العمرة (62)؛ يتميز بواجهته الكلاسيكية الأفقية العريضة من الحجر الرملي البيج الدافئ والأروقة المقوّسة والزجاج الأزرق العاكس.',
    descriptionEn:
      'Dar Al Tawhid Intercontinental in the front row on the western side directly facing King Fahd Gate (79) and Bab Al-Umrah (62), celebrated for its wide classical horizontal warm-sandstone facade, pointed-arch colonnades, and sky-blue curtain glass.',
  },
  {
    id: 'jabal-omar',
    nameAr: 'أبراج جبل عمر',
    nameEn: 'Jabal Omar Towers',
    subtitleAr: 'الجهة الغربية والجنوبية الغربية (الصف الثاني خلف دار التوحيد: كونراد، حياة ريجنسي، جميرا، العنوان، ماريوت)',
    subtitleEn: 'West & SW (2nd Row behind Dar Al Tawhid: Conrad, Hyatt Regency, Jumeirah, Address, Marriott)',
    position: [-230, 153, 24],
    cameraOffset: [-26, 114, 118],
    targetOffset: [-220, 68, 24],
    descriptionAr:
      'أبراج جبل عمر (كونراد، حياة ريجنسي، جميرا، العنوان، ماريوت) في الصف الثاني غرب وجنوب غرب المسجد الحرام خلف فندق دار التوحيد وأمام باب الملك فهد (79) وباب العمرة (62)؛ تضم صفاً أمامياً من الأبراج المتناسقة ذات الرواشين الحجازية وسوق الخليل، ويعلو خلفها برجا فندق العنوان التوأمان المتصلان بالجسر المعلق.',
    descriptionEn:
      'Jabal Omar Towers (Conrad, Hyatt Regency, Jumeirah, Address, Marriott) rising in the second row on the west and southwest behind Dar Al Tawhid facing King Fahd Gate (79) and Bab Al-Umrah (62), featuring front-row towers with Hijazi Rawashin above Souk Al-Khalil and the soaring twin Address towers linked by their skybridge.',
  },
  {
    id: 'anjum-makkah',
    nameAr: 'فندق أنجم مكة (جبل الكعبة)',
    nameEn: 'Anjum Hotel Makkah (Jabal Al-Kaaba)',
    subtitleAr: 'الجهة الشمالية الغربية — أمام ساحات وأبواب التوسعة السعودية الثالثة وباب الملك عبدالله (100)',
    subtitleEn: 'Northwest Side — Facing 3rd Saudi Expansion Plazas & King Abdullah Gate (100)',
    position: [-198, 88, -154],
    cameraOffset: [-110, 68, -86],
    targetOffset: [-198, 40, -154],
    descriptionAr:
      'فندق أنجم مكة على مرتفع جبل الكعبة شمال غرب المسجد الحرام، يتألف من 3 مبانٍ متدرجة متصلة على قاعدة (بوديوم) مشتركة بإجمالي 32 مستوى، ويجمع بين الطابع المكي والأندلسي بالكسوة الحجرية البيج الفاتح والأكتاف الرأسية وإطارات البرونز الداكن والزجاج الأزرق الداكن، مع قوس أندلسي علوي مفتوح وساحة بيازا ومظلات ونفق مشاة مكيف يتجه مباشرة نحو توسعة الملك عبدالله.',
    descriptionEn:
      'Anjum Hotel Makkah perched on Jabal Al-Kaaba northwest of the Sanctuary, comprising 3 interconnected stepped tower volumes on a shared 32-level podium blending Makkan-Andalusian heritage with modern engineering: creamy beige limestone cladding, projecting vertical pilasters, dark-bronze ribs and MEP belt, reflective blue-teal glazing, an open-sky Andalusian upper arch bridge, shaded arrival piazza canopies, and an air-conditioned pedestrian tunnel directly toward the King Abdullah Expansion.',
    infoSectionsAr: [
      {
        title: 'التكوين والهيئة المعمارية (32 مستوى)',
        items: [
          '3 مبانٍ متدرجة متصلة على قاعدة (بوديوم) مشتركة تضم 26 طابقاً فندقيًا (>1,700 غرفة و26 مصعداً) وطابق خدمات ميكانيكية (MEP) والأرضي والميزانين والأول و3 طوابق سفلية.',
          'أعمدة وبروزات رأسية تقسم الواجهة طوليًا، تتوجها أقواس أندلسية علوية وقوس سماوي مفتوح وتاج متدرج.',
          'قاعدة سفلية بأقواس واسعة وساحة خارجية (بيازا) مظللة ونفق مشاة مكيف يتجه مباشرة إلى توسعة الملك عبدالله.',
        ],
      },
      {
        title: 'الألوان والخامات الخارجية',
        items: [
          'اللون الرئيسي: بيج فاتح / رملي كريمي يغلب على الكسوة الحجرية والأعمدة والأقواس العلوية.',
          'التفاصيل والزجاج: إطارات وخطوط أفقية ورأسية باللون البني الداكن / البرونزي مع نوافذ زجاجية عاكسة باللون الأزرق الداكن والأخضر المزرق.',
        ],
      },
    ],
    infoSectionsEn: [
      {
        title: 'Massing & Architectural Profile (32 Levels)',
        items: [
          'Three interconnected stepped volumes on a shared podium spanning 26 hotel floors (>1,700 rooms, 26 elevators), MEP floor, ground, mezzanine, first floor, and 3 basement levels.',
          'Projecting vertical stone pilasters, Andalusian crown arches, an open-sky central arch bridge, and stepped upper parapets.',
          'Wide lower arcade, shaded arrival piazza canopies, and an air-conditioned pedestrian tunnel directly serving the King Abdullah Expansion.',
        ],
      },
      {
        title: 'Exterior Palette & Finishes',
        items: [
          'Primary Finish: Light sandy / creamy beige stone and aluminum cladding across walls, piers, and upper arches.',
          'Secondary Trim & Glazing: Deep bronze/brown horizontal & vertical reveal frames paired with reflective dark blue-teal windows.',
        ],
      },
    ],
  },
  {
    id: 'ghazza-towers',
    nameAr: 'فنادق وأبراج الغزة',
    nameEn: 'Al-Ghazza Hotels & Towers',
    subtitleAr: 'الجهة الشمالية — خلف التوسعة والساحة الشمالية وباب الملك عبدالله (100) مقابل أبراج الساعة',
    subtitleEn: 'North Side — Behind Northern Expansion & King Abdullah Gate (100), Opposite Clock Tower',
    position: [-10, 102, -218],
    cameraOffset: [26, 74, -126],
    targetOffset: [-10, 48, -218],
    descriptionAr:
      'مجمع فنادق وأبراج الغزة (مثل منارات غزة وجراند مكة) في الجهة الشمالية خلف التوسعة السعودية الثالثة والساحة الشمالية وباب الملك عبدالله (100)، في الجهة المقابلة لأبراج الساعة؛ يجمع بين برجي منارات غزة المتدرجين وكتلة فندق جراند مكة العريضة ذات الأقواس الإسلامية والواجهات الحجرية الدافئة.',
    descriptionEn:
      'Al-Ghazza Hotels & Towers complex (including Manarat Ghazza and Grand Makkah Hotel) on the north side behind the 3rd Saudi Expansion, Northern Plaza, and King Abdullah Gate (100), directly opposite the Clock Tower, combining the stepped twin Manarat Ghazza towers and the broad arched sandstone facade of Grand Makkah.',
  },
  {
    id: 'makkah-library',
    nameAr: 'مكتبة مكة المكرمة',
    nameEn: 'Makkah Al-Mukarramah Library',
    subtitleAr: 'الساحة الشرقية المبلطة — شرق أبواب المسعى وباب السلام مباشرة',
    subtitleEn: 'Eastern Paved Plaza — Directly East of Al-Mas\'a & Bab Al-Salam',
    position: [166, 8.5, -12],
    cameraOffset: [140, 7.2, 12.5],
    targetOffset: [166, 3.6, -12],
    descriptionAr:
      'مبنى تاريخي بسيط من طابقين بارتفاع نحو 10 أمتار (24 × 13 متراً)، يقف منفرداً وسط الساحة الشرقية المبلطة شرق أبواب المسعى بنحو 300 إلى 455 متراً أسفل سفح جبل أبي قبيس باتجاه الغزة؛ يتميز بواجهاته الكريمية المائلة للصفرة ونوافذه المستطيلة ذات الإطارات الخشبية البنية واللوحة الخضراء «مكتبة مكة المكرمة» فوق المدخل الغربي المقابل للمسجد الحرام.',
    descriptionEn:
      'A historic two-story rectangular building (~24m × 13m × 10m tall) standing standalone in the paved eastern courtyard east of Al-Mas\'a near the foot of Mount Abi Qubays toward Al-Ghazza, featuring warm yellowish-cream plaster walls, symmetrical brown wood-framed rectangular windows, low organizing pedestrian barriers, and the emerald green "Makkah Al-Mukarramah Library" signboard above its west-facing entrance.',
    infoSectionsAr: [
      {
        label: 'الموقع الدقيق:',
        text: 'تقع شرق المسجد الحرام مباشرة بعد الخروج من أبواب المسعى الشرقية عبر الساحة الشرقية المبلطة، منفردةً أسفل سفح جبل أبي قبيس باتجاه منطقة الغزة.',
      },
      {
        label: 'الشكل المعماري واللون:',
        text: 'مبنى مستطيل من طابقين (24م × 13م × ارتفاع 10م) بلون أبيض مائل للصفرة (كريمي / بيج فاتح) وإطارات ونوافذ خشبية بنية ولوحات إرشادية زرقاء، تحيط به حواجز تنظيمية منخفضة.',
      },
      {
        label: 'الواجهة الرئيسة:',
        text: 'تتجه غرباً نحو المسجد الحرام وتعلو مدخلها لوحة خضراء مكتوب عليها «مكتبة مكة المكرمة» مع نوافذ متناسقة.',
      },
    ],
    infoSectionsEn: [
      {
        label: 'Exact Location:',
        text: 'Directly east of Masjid al-Haram outside the eastern doors of Al-Mas\'a across the tiled Eastern Plaza, standing alone near the foothills of Mount Abi Qubays toward Al-Ghazza.',
      },
      {
        label: 'Architecture & Palette:',
        text: 'Two-story rectangular structure (24m × 13m × 10m) finished in pale yellowish-cream stucco with brown wood-framed windows, blue info boards, and low surrounding pedestrian barriers.',
      },
      {
        label: 'West Main Entrance:',
        text: 'Faces Masjid al-Haram to the west with a recessed main portal crowned by the green signboard «مكتبة مكة المكرمة».',
      },
    ],
  },
];

export interface TourExteriorLandmarkOrigin {
  landmarkId: string;
  nearestGateId: string;
  nameAr: string;
  nameEn: string;
  directionAr: string;
  directionEn: string;
  plazaStart: [number, number, number];
  gateOverviewCamStart: [number, number, number];
  gateOverviewCamEnd: [number, number, number];
  gateOverviewTarget: [number, number, number];
  step1Start: [number, number, number];
  step1End: [number, number, number];
  step2Waypoints: Array<[number, number, number]>;
}

export const TOUR_EXTERIOR_ORIGINS: TourExteriorLandmarkOrigin[] = [
  {
    landmarkId: 'clock-tower',
    nearestGateId: 'gate-1',
    nameAr: 'أبراج الساعة (وقف الملك عبدالعزيز)',
    nameEn: 'Makkah Royal Clock Tower',
    directionAr: 'الجهة الجنوبية',
    directionEn: 'South Side',
    plazaStart: [-10, 0.28, 124],
    gateOverviewCamStart: [-34, 48, 146],
    gateOverviewCamEnd: [-20, 18, 114],
    gateOverviewTarget: [-10, 10, 84],
    step1Start: [-10, 0.25, 92],
    step1End: [-10, 0.25, 92],
    step2Waypoints: [
      [-10, 0.22, 92],
      [-10, 0.22, 84],
      [-10, 0.22, 62],
      [-9.55, 0.22, 54.16],
      [-6.07, 0.22, 46.10],
      [-3.5, 0.22, 30.0],
      [3.0, 0.22, 18.0],
      [9.62, 0.22, 9.62],
    ],
  },
  {
    landmarkId: 'al-safwah',
    nearestGateId: 'gate-5',
    nameAr: 'أبراج الصفوة',
    nameEn: 'Al-Safwah Towers',
    directionAr: 'الجهة الجنوبية الشرقية (أجياد)',
    directionEn: 'Southeast Side (Ajyad)',
    plazaStart: [92, 0.28, 126],
    gateOverviewCamStart: [62, 44, 136],
    gateOverviewCamEnd: [32, 16, 112],
    gateOverviewTarget: [26, 9, 84],
    step1Start: [26, 0.25, 92],
    step1End: [26, 0.25, 92],
    step2Waypoints: [
      [26, 0.22, 92],
      [26, 0.22, 84],
      [26, 0.22, 62],
      [17.0, 0.22, 56.0],
      [15.89, 0.22, 53.07],
      [12.04, 0.22, 44.92],
      [10.0, 0.22, 24.0],
      [9.62, 0.22, 9.62],
    ],
  },
  {
    landmarkId: 'makkah-hotel',
    nearestGateId: 'gate-79',
    nameAr: 'فندق وأبراج شركة مكة',
    nameEn: 'Makkah Hotel & Towers (Hilton)',
    directionAr: 'الجهة الجنوبية الغربية',
    directionEn: 'Southwest Side',
    plazaStart: [-110, 0.28, 72],
    gateOverviewCamStart: [-124, 46, 76],
    gateOverviewCamEnd: [-112, 18, 34],
    gateOverviewTarget: [-86, 10, 24],
    step1Start: [-92, 0.25, 24],
    step1End: [-92, 0.25, 24],
    step2Waypoints: [
      [-92, 0.22, 24],
      [-86, 0.22, 24],
      [-62, 0.22, 24],
      [-52.06, 0.22, 18.95],
      [-42.96, 0.22, 17.79],
      [-22, 0.22, 13.5],
      [-6, 0.22, 14.5],
      [5.5, 0.22, 12.6],
      [9.62, 0.22, 9.62],
    ],
  },
  {
    landmarkId: 'dar-al-tawhid',
    nearestGateId: 'gate-79',
    nameAr: 'فندق دار التوحيد إنتركونتيننتال',
    nameEn: 'Dar Al Tawhid Intercontinental',
    directionAr: 'الجهة الغربية (الصف الأول)',
    directionEn: 'West Side (First Row)',
    plazaStart: [-110, 0.28, 12],
    gateOverviewCamStart: [-132, 46, 42],
    gateOverviewCamEnd: [-112, 18, 32],
    gateOverviewTarget: [-86, 10, 24],
    step1Start: [-92, 0.25, 24],
    step1End: [-92, 0.25, 24],
    step2Waypoints: [
      [-92, 0.22, 24],
      [-86, 0.22, 24],
      [-62, 0.22, 24],
      [-52.06, 0.22, 18.95],
      [-42.96, 0.22, 17.79],
      [-22, 0.22, 13.5],
      [-6, 0.22, 14.5],
      [5.5, 0.22, 12.6],
      [9.62, 0.22, 9.62],
    ],
  },
  {
    landmarkId: 'jabal-omar',
    nearestGateId: 'gate-62',
    nameAr: 'أبراج جبل عمر',
    nameEn: 'Jabal Omar Towers',
    directionAr: 'الجهة الغربية والجنوبية الغربية (الصف الثاني)',
    directionEn: 'West & Southwest Side (Second Row)',
    plazaStart: [-110, 0.28, -32],
    gateOverviewCamStart: [-112, 42, -64],
    gateOverviewCamEnd: [-92, 18, -44],
    gateOverviewTarget: [-54, 9, -34],
    step1Start: [-58, 0.25, -35],
    step1End: [-58, 0.25, -35],
    step2Waypoints: [
      [-58, 0.22, -35],
      [-54, 0.22, -34],
      [-46.29, 0.22, -30.44],
      [-40.27, 0.22, -23.25],
      [-22, 0.22, -10.0],
      [-12.0, 0.22, 5.0],
      [-3.0, 0.22, 12.8],
      [5.5, 0.22, 12.0],
      [9.62, 0.22, 9.62],
    ],
  },
  {
    landmarkId: 'anjum-makkah',
    nearestGateId: 'gate-100',
    nameAr: 'فندق أنجم مكة (جبل الكعبة)',
    nameEn: 'Anjum Hotel Makkah (Jabal Al-Kaaba)',
    directionAr: 'الجهة الشمالية الغربية',
    directionEn: 'Northwest Side',
    plazaStart: [-94, 0.28, -176],
    gateOverviewCamStart: [-42, 54, -206],
    gateOverviewCamEnd: [-16, 22, -180],
    gateOverviewTarget: [0, 12, -155],
    step1Start: [0, 0.25, -158],
    step1End: [0, 0.25, -158],
    step2Waypoints: [
      [0, 0.22, -158],
      [0, 0.22, -132],
      [0, 0.22, -102],
      [0, 0.22, -63],
      [3.3, 0.22, -58.0],
      [3.22, 0.22, -55.31],
      [4.70, 0.22, -50.87],
      [6.34, 0.22, -48.18],
      [6.07, 0.22, -46.10],
      [6.0, 0.22, -28.0],
      [12.5, 0.22, -12.0],
      [14.2, 0.22, -2.0],
      [13.0, 0.22, 5.5],
      [9.62, 0.22, 9.62],
    ],
  },
  {
    landmarkId: 'ghazza-towers',
    nearestGateId: 'gate-100',
    nameAr: 'فنادق وأبراج الغزة',
    nameEn: 'Al-Ghazza Hotels & Towers',
    directionAr: 'الجهة الشمالية',
    directionEn: 'North Side',
    plazaStart: [-10, 0.28, -176],
    gateOverviewCamStart: [-32, 50, -202],
    gateOverviewCamEnd: [-14, 22, -180],
    gateOverviewTarget: [0, 12, -155],
    step1Start: [0, 0.25, -158],
    step1End: [0, 0.25, -158],
    step2Waypoints: [
      [0, 0.22, -158],
      [0, 0.22, -132],
      [0, 0.22, -102],
      [0, 0.22, -63],
      [3.3, 0.22, -58.0],
      [3.22, 0.22, -55.31],
      [4.70, 0.22, -50.87],
      [6.34, 0.22, -48.18],
      [6.07, 0.22, -46.10],
      [6.0, 0.22, -28.0],
      [12.5, 0.22, -12.0],
      [14.2, 0.22, -2.0],
      [13.0, 0.22, 5.5],
      [9.62, 0.22, 9.62],
    ],
  },
  {
    landmarkId: 'makkah-library',
    nearestGateId: 'gate-19',
    nameAr: 'مكتبة مكة المكرمة',
    nameEn: 'Makkah Al-Mukarramah Library',
    directionAr: 'الجهة الشرقية (الساحة الشرقية)',
    directionEn: 'East Side (Eastern Plaza)',
    plazaStart: [114, 0.28, -8],
    gateOverviewCamStart: [134, 42, -18],
    gateOverviewCamEnd: [116, 16, 0],
    gateOverviewTarget: [88.7, 8, 0],
    step1Start: [92, 0.25, 0],
    step1End: [92, 0.25, 0],
    step2Waypoints: [
      [92, 0.22, 0],
      [88.7, 0.22, 0],
      [87.8, 0.22, 2.2],
      [86.0, 0.22, 3.0],
      [76.05, 0.22, 3.1],
      [70.75, 0.22, 3.1],
      [66.5, 0.22, 3.1],
      [66.5, 0.22, 32],
      [66.5, 0.22, 48.0],
      [62.5, 0.22, 52.1],
      [59.4, 0.22, 52.7],
      [54.2, 0.15, 53.28],
      [44.5, 0.22, 48.0],
      [38.02, 0.22, 40.30],
      [32.88, 0.22, 32.88],
      [18.5, 0.22, 18.0],
      [9.62, 0.22, 9.62],
    ],
  },
];

// Outer courtyard ring around the entire Masjid al-Haram footprint (clears all buildings, umbrellas, lamps & minarets)
const RING_X_MIN = -106.0;
const RING_X_MAX = 99.0;
const RING_Z_MIN = -175.0;
const RING_Z_MAX = 121.5;
const RING_W = RING_X_MAX - RING_X_MIN; // 205 (South/North)
const RING_D = RING_Z_MAX - RING_Z_MIN; // 296.5 (East/West)
const RING_PERIM = 2 * (RING_W + RING_D); // 1003

// Perimeter corners + intermediate stations ordered counter-clockwise so CatmullRom curves stay straight along ring corridors
const RING_STATIONS: Array<{ s: number; pt: [number, number, number] }> = [
  { s: 0, pt: [RING_X_MIN, 0.28, RING_Z_MAX] },
  { s: RING_W * 0.5, pt: [(RING_X_MIN + RING_X_MAX) * 0.5, 0.28, RING_Z_MAX] },
  { s: RING_W, pt: [RING_X_MAX, 0.28, RING_Z_MAX] },
  { s: RING_W + (RING_Z_MAX - 88), pt: [RING_X_MAX, 0.28, 88] },
  { s: RING_W + (RING_Z_MAX - 45), pt: [RING_X_MAX, 0.28, 45] },
  { s: RING_W + (RING_Z_MAX - 0), pt: [RING_X_MAX, 0.28, 0] },
  { s: RING_W + (RING_Z_MAX - (-45)), pt: [RING_X_MAX, 0.28, -45] },
  { s: RING_W + (RING_Z_MAX - (-88)), pt: [RING_X_MAX, 0.28, -88] },
  { s: RING_W + RING_D, pt: [RING_X_MAX, 0.28, RING_Z_MIN] },
  { s: RING_W + RING_D + RING_W * 0.5, pt: [(RING_X_MIN + RING_X_MAX) * 0.5, 0.28, RING_Z_MIN] },
  { s: 2 * RING_W + RING_D, pt: [RING_X_MIN, 0.28, RING_Z_MIN] },
  { s: 2 * RING_W + RING_D + (-88 - RING_Z_MIN), pt: [RING_X_MIN, 0.28, -88] },
  { s: 2 * RING_W + RING_D + (0 - RING_Z_MIN), pt: [RING_X_MIN, 0.28, 0] },
  { s: 2 * RING_W + RING_D + (60 - RING_Z_MIN), pt: [RING_X_MIN, 0.28, 60] },
];

type RingSide = 'south' | 'east' | 'north' | 'west';

const snapPointToRing = (
  x: number,
  z: number,
  preferredSide?: RingSide
): { pt: [number, number, number]; s: number } => {
  const cx = Math.max(RING_X_MIN, Math.min(RING_X_MAX, x));
  const cz = Math.max(RING_Z_MIN, Math.min(RING_Z_MAX, z));

  let side: RingSide | undefined = preferredSide;
  if (!side) {
    const dSouth = Math.abs(z - RING_Z_MAX);
    const dNorth = Math.abs(z - RING_Z_MIN);
    const dEast = Math.abs(x - RING_X_MAX);
    const dWest = Math.abs(x - RING_X_MIN);
    const minD = Math.min(dSouth, dNorth, dEast, dWest);
    if (minD === dSouth) side = 'south';
    else if (minD === dEast) side = 'east';
    else if (minD === dNorth) side = 'north';
    else side = 'west';
  }

  if (side === 'south') {
    return { pt: [cx, 0.28, RING_Z_MAX], s: cx - RING_X_MIN };
  }
  if (side === 'east') {
    return { pt: [RING_X_MAX, 0.28, cz], s: RING_W + (RING_Z_MAX - cz) };
  }
  if (side === 'north') {
    return { pt: [cx, 0.28, RING_Z_MIN], s: RING_W + RING_D + (RING_X_MAX - cx) };
  }
  return { pt: [RING_X_MIN, 0.28, cz], s: 2 * RING_W + RING_D + (cz - RING_Z_MIN) };
};

export const buildExteriorLandmarkToGateWaypoints = (
  landmarkId: string,
  gate: HaramGateInfo
): Array<[number, number, number]> => {
  const origin =
    TOUR_EXTERIOR_ORIGINS.find((o) => o.landmarkId === landmarkId) || TOUR_EXTERIOR_ORIGINS[0];
  const startPt: [number, number, number] = [...origin.plazaStart];

  let startSide: RingSide = 'south';
  if (
    landmarkId === 'jabal-omar' ||
    landmarkId === 'dar-al-tawhid' ||
    landmarkId === 'makkah-hotel'
  ) {
    startSide = 'west';
  } else if (landmarkId === 'anjum-makkah' || landmarkId === 'ghazza-towers') {
    startSide = 'north';
  } else if (landmarkId === 'makkah-library') {
    startSide = 'east';
  }

  const startRing = snapPointToRing(startPt[0], startPt[2], startSide);

  let gateSide: RingSide = 'south';
  let ringAnchorX = gate.position[0];
  let ringAnchorZ = gate.position[2];
  const tailPoints: Array<[number, number, number]> = [];

  switch (gate.id) {
    case 'gate-1':
      gateSide = 'south';
      ringAnchorX = -10.0;
      tailPoints.push([-10.0, 0.28, 104.0], [-10.0, 0.28, 87.6]);
      break;
    case 'gate-5':
      gateSide = 'south';
      ringAnchorX = 28.5;
      tailPoints.push([28.5, 0.28, 103.5], [28.2, 0.28, 97.5], [26.0, 0.28, 87.6]);
      break;
    case 'gate-8':
      gateSide = 'south';
      ringAnchorX = 51.2;
      tailPoints.push([51.2, 0.28, 111.0], [50.6, 0.28, 98.0], [48.6, 0.28, 85.0], [48.5, 0.28, 77.5]);
      break;
    case 'gate-13':
      gateSide = 'south';
      ringAnchorX = 73.4;
      tailPoints.push([73.4, 0.28, 108.0], [73.4, 0.28, 102.3]);
      break;
    case 'gate-15':
      gateSide = 'east';
      ringAnchorZ = 28.0;
      tailPoints.push([92.1, 0.28, 28.0]);
      break;
    case 'gate-19':
      gateSide = 'east';
      ringAnchorZ = 0.0;
      tailPoints.push([92.2, 0.28, 0.0]);
      break;
    case 'gate-22':
      gateSide = 'east';
      ringAnchorZ = -28.0;
      tailPoints.push([92.1, 0.28, -28.0]);
      break;
    case 'gate-25':
      gateSide = 'east';
      ringAnchorZ = -94.0;
      tailPoints.push([84.0, 0.28, -94.0], [73.4, 0.28, -93.0], [73.4, 0.28, -85.0]);
      break;
    case 'gate-40':
      gateSide = 'north';
      ringAnchorX = 0.0;
      tailPoints.push(
        [0.0, 0.28, -162.0],
        [0.0, 0.28, -155.0],
        [0.0, 0.28, -132.0],
        [0.0, 0.28, -102.0],
        [0.0, 0.28, -74.0],
        [0.0, 0.28, -66.2],
        [4.5, 0.28, -66.2],
        [20.0, 0.28, -66.2],
        [42.0, 0.28, -66.4],
        [42.0, 0.28, -63.2]
      );
      break;
    case 'gate-45':
      gateSide = 'north';
      ringAnchorX = 0.0;
      tailPoints.push(
        [0.0, 0.28, -162.0],
        [0.0, 0.28, -155.0],
        [0.0, 0.28, -132.0],
        [0.0, 0.28, -102.0],
        [0.0, 0.28, -74.0],
        [0.0, 0.28, -66.6]
      );
      break;
    case 'gate-53':
      gateSide = 'north';
      ringAnchorX = 0.0;
      tailPoints.push(
        [0.0, 0.28, -162.0],
        [0.0, 0.28, -155.0],
        [0.0, 0.28, -132.0],
        [0.0, 0.28, -102.0],
        [0.0, 0.28, -74.0],
        [0.0, 0.28, -66.2],
        [-4.5, 0.28, -66.2],
        [-20.0, 0.28, -66.2],
        [-35.8, 0.28, -66.2],
        [-36.0, 0.28, -62.2],
        [-37.5, 0.28, -61.95],
        [-39.0, 0.28, -61.85]
      );
      break;
    case 'gate-100':
      gateSide = 'north';
      ringAnchorX = 0.0;
      tailPoints.push([0.0, 0.28, -165.0], [0.0, 0.28, -158.6]);
      break;
    case 'gate-104':
      gateSide = 'north';
      ringAnchorX = 28.0;
      tailPoints.push([28.0, 0.28, -164.0], [29.6, 0.28, -156.5], [30.0, 0.28, -153.4]);
      break;
    case 'gate-142':
      gateSide = 'north';
      ringAnchorX = -28.0;
      tailPoints.push([-28.0, 0.28, -164.0], [-29.6, 0.28, -156.5], [-30.0, 0.28, -153.4]);
      break;
    case 'gate-119':
      gateSide = 'east';
      ringAnchorZ = -94.0;
      tailPoints.push([64.0, 0.28, -94.0], [59.8, 0.28, -90.4], [57.8, 0.28, -87.4]);
      break;
    case 'gate-160':
      gateSide = 'west';
      ringAnchorZ = -86.0;
      tailPoints.push([-92.0, 0.28, -86.0], [-79.4, 0.28, -86.0]);
      break;
    case 'gate-62':
      gateSide = 'west';
      ringAnchorZ = -42.0;
      tailPoints.push([-78.0, 0.28, -42.0], [-61.5, 0.28, -38.7], [-56.9, 0.28, -35.8]);
      break;
    case 'gate-70':
      gateSide = 'west';
      ringAnchorZ = -6.5;
      tailPoints.push([-88.0, 0.28, -6.5], [-72.0, 0.28, -6.8], [-66.9, 0.28, -6.3]);
      break;
    case 'gate-79':
      gateSide = 'west';
      ringAnchorZ = 24.0;
      tailPoints.push([-96.0, 0.28, 24.0], [-89.5, 0.28, 24.0]);
      break;
    case 'gate-88':
      if (startSide === 'west' || landmarkId === 'anjum-makkah') {
        gateSide = 'west';
        ringAnchorZ = 82.0;
        tailPoints.push([-82.0, 0.28, 82.0], [-62.0, 0.28, 82.0], [-60.0, 0.28, 79.0], [-60.0, 0.28, 71.5]);
      } else {
        gateSide = 'south';
        ringAnchorX = -60.0;
        tailPoints.push([-60.0, 0.28, 102.0], [-60.0, 0.28, 82.0], [-60.0, 0.28, 71.5]);
      }
      break;
    default: {
      const [gx, , gz] = gate.position;
      const [ex, , ez] = gate.exteriorCamera;
      const dx = ex - gx;
      const dz = ez - gz;
      const dLen = Math.hypot(dx, dz) || 1;
      const ux = dx / dLen;
      const uz = dz / dLen;
      ringAnchorX = gx + ux * 11;
      ringAnchorZ = gz + uz * 11;
      tailPoints.push([ringAnchorX, 0.28, ringAnchorZ], [gx + ux * 3.4, 0.28, gz + uz * 3.4]);
      break;
    }
  }

  const endRing = snapPointToRing(ringAnchorX, ringAnchorZ, gateSide);

  // Walk the shorter arc along the outer courtyard rectangle from startRing.s to endRing.s
  const ccwDist = (endRing.s - startRing.s + RING_PERIM) % RING_PERIM;
  const cwDist = (startRing.s - endRing.s + RING_PERIM) % RING_PERIM;
  const stationPts: Array<[number, number, number]> = [];

  if (ccwDist <= cwDist) {
    RING_STATIONS.map((c) => ({
      dist: (c.s - startRing.s + RING_PERIM) % RING_PERIM,
      pt: c.pt,
    }))
      .filter((item) => item.dist > 3 && item.dist < ccwDist - 3)
      .sort((a, b) => a.dist - b.dist)
      .forEach((c) => stationPts.push(c.pt));
  } else {
    RING_STATIONS.map((c) => ({
      dist: (startRing.s - c.s + RING_PERIM) % RING_PERIM,
      pt: c.pt,
    }))
      .filter((item) => item.dist > 3 && item.dist < cwDist - 3)
      .sort((a, b) => a.dist - b.dist)
      .forEach((c) => stationPts.push(c.pt));
  }

  const raw: Array<[number, number, number]> = [
    startPt,
    startRing.pt,
    ...stationPts,
    endRing.pt,
    ...tailPoints,
  ];

  // Deduplicate nearby consecutive points so spline stays taut and never loops
  const deduped: Array<[number, number, number]> = [];
  for (let i = 0; i < raw.length; i++) {
    const pt = raw[i];
    if (deduped.length === 0) {
      deduped.push(pt);
      continue;
    }
    const prev = deduped[deduped.length - 1];
    const d = Math.hypot(pt[0] - prev[0], pt[2] - prev[2]);
    if (d >= 2.2 || i === raw.length - 1) {
      deduped.push(pt);
    }
  }
  return deduped;
};

export const buildGateInteriorWaypoints = (
  gate: HaramGateInfo
): Array<[number, number, number]> => {
  switch (gate.id) {
    case 'gate-1':
      return [
        [-10.0, 0.28, 92.0],
        [-10.0, 0.28, 84.0],
        [-10.0, 0.28, 62.0],
        [-9.55, 0.28, 54.16],
        [-6.07, 0.28, 46.10],
        [-3.0, 0.28, 22.0],
      ];
    case 'gate-5':
      return [
        [26.5, 0.28, 92.0],
        [26.0, 0.28, 84.0],
        [26.0, 0.28, 62.0],
        [17.0, 0.28, 56.0],
        [15.89, 0.28, 53.07],
        [12.04, 0.28, 44.92],
        [6.5, 0.28, 21.0],
      ];
    case 'gate-8':
      return [
        [48.5, 0.28, 82.0],
        [48.5, 0.28, 74.0],
        [48.5, 0.28, 62.0],
        [39.5, 0.28, 52.0],
        [33.08, 0.28, 44.44],
        [28.31, 0.28, 36.89],
        [15.0, 0.28, 20.0],
      ];
    case 'gate-13':
      return [
        [73.4, 0.28, 106.5],
        [73.4, 0.28, 98.8],
        [73.4, 0.28, 84.0],
        [79.5, 0.28, 76.5],
        [80.2, 0.28, 70.0],
        [79.5, 0.28, 58.0],
      ];
    case 'gate-15':
      return [
        [95.0, 0.28, 28.0],
        [88.7, 0.28, 28.0],
        [86.55, 0.28, 27.25],
        [80.2, 0.28, 27.25],
        [80.2, 0.28, 42.0],
        [79.5, 0.28, 58.0],
      ];
    case 'gate-19':
      return [
        [95.0, 0.28, 0.0],
        [88.7, 0.28, 0.0],
        [87.8, 0.28, 2.2],
        [86.0, 0.28, 3.0],
        [76.05, 0.28, 3.1],
        [70.75, 0.28, 3.1],
        [66.5, 0.28, 3.1],
        [66.5, 0.28, 28.0],
        [66.5, 0.28, 56.0],
      ];
    case 'gate-22':
      return [
        [95.0, 0.28, -28.0],
        [88.7, 0.28, -28.0],
        [86.55, 0.28, -27.25],
        [80.8, 0.28, -27.25],
        [80.2, 0.28, -42.0],
        [79.5, 0.28, -58.0],
      ];
    case 'gate-25':
      return [
        [73.4, 0.28, -90.0],
        [73.4, 0.28, -81.5],
        [73.4, 0.28, -79.2],
        [80.2, 0.28, -75.5],
        [80.2, 0.28, -69.5],
        [79.5, 0.28, -58.0],
      ];
    case 'gate-40':
      return [
        [42.0, 0.28, -66.0],
        [42.0, 0.28, -60.0],
        [35.5, 0.28, -47.7],
        [33.08, 0.28, -44.44],
        [28.31, 0.28, -36.89],
        [16.0, 0.28, -21.0],
      ];
    case 'gate-45':
      return [
        [0.0, 0.28, -70.5],
        [0.0, 0.28, -63.0],
        [3.3, 0.28, -58.0],
        [3.22, 0.28, -55.31],
        [4.70, 0.28, -50.87],
        [6.34, 0.28, -48.18],
        [6.07, 0.28, -46.10],
        [4.0, 0.28, -32.0],
        [0.0, 0.28, -22.0],
      ];
    case 'gate-53':
      return [
        [-36.0, 0.28, -65.5],
        [-36.0, 0.28, -62.2],
        [-38.8, 0.28, -61.9],
        [-39.0, 0.28, -60.0],
        [-32.97, 0.28, -50.73],
        [-29.5, 0.28, -51.1],
        [-27.70, 0.28, -47.98],
        [-23.25, 0.28, -40.27],
        [-14.0, 0.28, -21.0],
      ];
    case 'gate-100':
      return [
        [0.0, 0.28, -164.0],
        [0.0, 0.28, -155.0],
        [0.0, 0.28, -132.0],
        [0.0, 0.28, -102.0],
        [0.0, 0.28, -72.0],
        [0.0, 0.28, -63.0],
        [3.3, 0.28, -58.0],
        [3.22, 0.28, -55.31],
        [4.70, 0.28, -50.87],
        [6.34, 0.28, -48.18],
        [6.07, 0.28, -46.10],
        [4.0, 0.28, -32.0],
        [0.0, 0.28, -22.0],
      ];
    case 'gate-104':
      return [
        [29.6, 0.28, -156.5],
        [30.0, 0.28, -150.0],
        [28.5, 0.28, -145.5],
        [28.5, 0.28, -139.5],
        [10.5, 0.28, -139.5],
        [0.0, 0.28, -137.0],
        [0.0, 0.28, -132.0],
        [0.0, 0.28, -102.0],
        [0.0, 0.28, -72.0],
        [0.0, 0.28, -63.0],
        [3.3, 0.28, -58.0],
        [3.22, 0.28, -55.31],
        [4.70, 0.28, -50.87],
        [6.34, 0.28, -48.18],
        [6.07, 0.28, -46.10],
        [4.0, 0.28, -32.0],
        [0.0, 0.28, -22.0],
      ];
    case 'gate-142':
      return [
        [-29.6, 0.28, -156.5],
        [-30.0, 0.28, -150.0],
        [-28.5, 0.28, -145.5],
        [-28.5, 0.28, -139.5],
        [-10.5, 0.28, -139.5],
        [0.0, 0.28, -137.0],
        [0.0, 0.28, -132.0],
        [0.0, 0.28, -102.0],
        [0.0, 0.28, -72.0],
        [0.0, 0.28, -63.0],
        [-3.3, 0.28, -58.0],
        [-3.22, 0.28, -55.31],
        [-4.70, 0.28, -50.87],
        [-6.34, 0.28, -48.18],
        [-6.07, 0.28, -46.10],
        [-4.0, 0.28, -32.0],
        [0.0, 0.28, -22.0],
      ];
    case 'gate-119':
      return [
        [59.8, 0.28, -90.4],
        [57.8, 0.28, -87.4],
        [56.1, 0.28, -86.9],
        [53.2, 0.28, -86.5],
        [9.5, 0.28, -86.5],
        [0.0, 0.28, -86.5],
        [0.0, 0.28, -72.0],
        [0.0, 0.28, -63.0],
        [3.3, 0.28, -58.0],
        [3.22, 0.28, -55.31],
        [4.70, 0.28, -50.87],
        [6.34, 0.28, -48.18],
        [6.07, 0.28, -46.10],
        [4.0, 0.28, -32.0],
        [0.0, 0.28, -22.0],
      ];
    case 'gate-160':
      return [
        [-84.0, 0.28, -86.0],
        [-76.0, 0.28, -86.0],
        [-67.0, 0.28, -86.25],
        [-54.5, 0.28, -86.5],
        [-9.5, 0.28, -87.1],
        [0.0, 0.28, -87.0],
        [0.0, 0.28, -72.0],
        [0.0, 0.28, -63.0],
        [-3.3, 0.28, -58.0],
        [-3.22, 0.28, -55.31],
        [-4.70, 0.28, -50.87],
        [-6.34, 0.28, -48.18],
        [-6.07, 0.28, -46.10],
        [-4.0, 0.28, -32.0],
        [0.0, 0.28, -22.0],
      ];
    case 'gate-62':
      return [
        [-61.5, 0.28, -38.7],
        [-54.0, 0.28, -34.0],
        [-46.29, 0.28, -30.44],
        [-40.27, 0.28, -23.25],
        [-20.0, 0.28, -12.0],
      ];
    case 'gate-70':
      return [
        [-72.0, 0.28, -6.8],
        [-63.5, 0.28, -6.0],
        [-55.03, 0.28, -6.43],
        [-46.10, 0.28, -6.07],
        [-22.0, 0.28, -3.5],
      ];
    case 'gate-79':
      return [
        [-95.0, 0.28, 24.0],
        [-86.0, 0.28, 24.0],
        [-62.0, 0.28, 24.0],
        [-52.06, 0.28, 18.95],
        [-42.96, 0.28, 17.79],
        [-20.0, 0.28, 10.0],
      ];
    case 'gate-88':
      return [
        [-60.0, 0.28, 76.0],
        [-60.0, 0.28, 68.0],
        [-60.0, 0.28, 56.0],
        [-38.02, 0.28, 40.30],
        [-32.88, 0.28, 32.88],
        [-16.0, 0.28, 16.0],
      ];
    default: {
      const outsideX = gate.exteriorCamera[0] * 0.35 + gate.position[0] * 0.65;
      const outsideZ = gate.exteriorCamera[2] * 0.35 + gate.position[2] * 0.65;
      return [
        [outsideX, 0.28, outsideZ],
        [gate.position[0], 0.28, gate.position[2]],
        [gate.interiorWalkPoint[0], 0.28, gate.interiorWalkPoint[2]],
      ];
    }
  }
};

export const HARAM_GATES: HaramGateInfo[] = [
  // ================= SOUTH SIDE (+Z): King Abdulaziz Gate -> Ajyad -> Safa =================
  {
    id: 'gate-1',
    number: '1',
    nameAr: 'باب الملك عبدالعزيز',
    nameEn: 'King Abdulaziz Gate',
    direction: 'south',
    isMajor: true,
    position: [-10, 0, 84],
    exteriorCamera: [-16, 15, 114],
    interiorWalkPoint: [-10, 2.4, 34],
    leadsTo: 'mataf',
    descriptionAr: 'البوابة الرئيسية الكبرى في الجهة الجنوبية للمسجد الحرام بمآذنها التوأمية، مقابلة لوقف الملك عبدالعزيز، وتؤدي مباشرة إلى صحن المطاف.',
    descriptionEn: 'The grand southern main entrance flanked by twin minarets facing the Clock Tower plaza, leading directly into the Mataf.',
  },
  {
    id: 'gate-5',
    number: '5',
    nameAr: 'باب أجياد',
    nameEn: 'Bab Ajyad',
    direction: 'south',
    isMajor: true,
    position: [26, 0, 84],
    exteriorCamera: [31, 14, 110],
    interiorWalkPoint: [22, 2.4, 31],
    leadsTo: 'mataf',
    descriptionAr: 'من الأبواب التاريخية المعروفة جهة أجياد جنوب شرق الحرم، قريب من الحجر الأسود والمسعى.',
    descriptionEn: 'Historic Ajyad entrance on the southeast side, convenient for reaching the Black Stone corner and Mas\'a.',
  },
  {
    id: 'gate-8',
    number: '8',
    nameAr: 'باب إسماعيل',
    nameEn: 'Bab Ismail',
    direction: 'south',
    isMajor: true,
    position: [48.5, 0, 74],
    exteriorCamera: [48.5, 13, 99],
    interiorWalkPoint: [40, 2.4, 30],
    leadsTo: 'mataf',
    descriptionAr: 'من الأبواب الشهيرة في الجهة الجنوبية الشرقية قرب الصفا، ويصل سريعاً إلى الحجر الأسود والصفا.',
    descriptionEn: 'Well-known southeastern gate near Al-Safa, offering quick access to the Black Stone and Safa.',
  },
  {
    id: 'gate-13',
    number: '13',
    nameAr: 'باب الصفا الرئيسي',
    nameEn: 'Bab Al-Safa Main Gate',
    direction: 'east',
    isMajor: true,
    position: [73.4, 0, 98.8],
    exteriorCamera: [75.4, 14, 124],
    interiorWalkPoint: [73.4, 2.4, 67],
    leadsTo: 'masa',
    descriptionAr: 'البوابة الكبرى عند قبة الصفا في الطرف الجنوبي للمسعى، يدخل منها القاصدون لبداية السعي.',
    descriptionEn: 'Grand portal beneath the Safa dome at the southern end of Al-Mas\'a.',
  },

  // ================= EAST SIDE (+X): Along Al-Mas'a -> Bab Al-Salam -> Marwah =================
  {
    id: 'gate-15',
    number: '15',
    nameAr: 'باب بني شيبة',
    nameEn: 'Bab Bani Shaibah',
    direction: 'east',
    position: [88.7, 0, 28],
    exteriorCamera: [112, 12, 30],
    interiorWalkPoint: [79.5, 2.4, 26],
    leadsTo: 'masa',
    descriptionAr: 'باب شرقي يحمل اسم سدنة الكعبة (بني شيبة)، يفتح على النصف الجنوبي للمسعى.',
    descriptionEn: 'Eastern gate named after the custodians of the Kaaba, opening onto the southern Mas\'a.',
  },
  {
    id: 'gate-19',
    number: '19',
    nameAr: 'باب السلام',
    nameEn: 'Bab Al-Salam',
    direction: 'east',
    isMajor: true,
    position: [88.7, 0, 0],
    exteriorCamera: [115, 14, 0],
    interiorWalkPoint: [65.5, 2.4, 0],
    leadsTo: 'masa',
    descriptionAr: 'من أعرق أبواب المسجد الحرام في الجهة الشرقية؛ يفتح على قلب ممر المسعى بين الصفا والمروة.',
    descriptionEn: 'One of the most historic eastern gates of Masjid al-Haram, opening into the heart of Al-Mas\'a gallery.',
  },
  {
    id: 'gate-22',
    number: '22',
    nameAr: 'باب علي رضي الله عنه',
    nameEn: 'Bab Ali',
    direction: 'east',
    position: [88.7, 0, -28],
    exteriorCamera: [112, 12, -28],
    interiorWalkPoint: [78.5, 2.4, -26],
    leadsTo: 'masa',
    descriptionAr: 'باب في الواجهة الشرقية يربط الساحة الشرقية بالنصف الشمالي من المسعى.',
    descriptionEn: 'Eastern gate connecting the east courtyard to the northern half of Al-Mas\'a.',
  },
  {
    id: 'gate-25',
    number: '25',
    nameAr: 'باب المروة الرئيسي',
    nameEn: 'Bab Al-Marwah Main Gate',
    direction: 'east',
    isMajor: true,
    position: [73.4, 0, -81.5],
    exteriorCamera: [75.4, 13, -108],
    interiorWalkPoint: [73.4, 2.4, -67],
    leadsTo: 'masa',
    descriptionAr: 'البوابة الكبرى عند جبل المروة في الطرف الشمالي للمسعى، يخرج منها المعتمرون بعد التحلل أو يتجهون منها للساحة الشرقية.',
    descriptionEn: 'Grand portal at Mount Marwah at the northern end of Al-Mas\'a where pilgrims conclude Sa\'i.',
  },

  // ================= NORTH SIDE (-Z): Historic Al-Fath & Northern Riwaq =================
  {
    id: 'gate-40',
    number: '40',
    nameAr: 'باب المدّعى',
    nameEn: 'Bab Al-Mudda\'a',
    direction: 'north',
    position: [42, 0, -60],
    exteriorCamera: [44, 12, -82],
    interiorWalkPoint: [34, 2.4, -32],
    leadsTo: 'mataf',
    descriptionAr: 'باب تاريخي في الجهة الشمالية الشرقية يصل بين ساحات الشمال والأروقة الداخلية.',
    descriptionEn: 'Historic northeastern gate connecting northern plazas to the inner colonnades.',
  },
  {
    id: 'gate-45',
    number: '45',
    nameAr: 'باب الفتح',
    nameEn: 'Bab Al-Fath',
    direction: 'north',
    isMajor: true,
    position: [0, 0, -63],
    exteriorCamera: [0, 14, -92],
    interiorWalkPoint: [0, 2.4, -34],
    leadsTo: 'mataf',
    descriptionAr: 'البوابة الشمالية الرئيسية التاريخية بمآذنها التوأمية، ومنها دخل النبي ﷺ مكة يوم الفتح؛ وتصل مباشرة إلى حِجر إسماعيل والمطاف.',
    descriptionEn: 'The grand historic northern gate with twin minarets, connecting straight toward Hijr Ismail and the northern Mataf.',
  },
  {
    id: 'gate-53',
    number: '53',
    nameAr: 'باب القدس',
    nameEn: 'Bab Al-Quds',
    direction: 'north',
    position: [-39, 0, -60],
    exteriorCamera: [-42, 12, -82],
    interiorWalkPoint: [-30, 2.4, -30],
    leadsTo: 'mataf',
    descriptionAr: 'باب في الركن الشمالي الغربي يسهل الانتقال نحو التوسعة الثالثة وباب العمرة.',
    descriptionEn: 'Northwestern corner gate facilitating movement toward the 3rd Expansion and Bab Al-Umrah.',
  },

  // ================= 3RD SAUDI EXPANSION (-Z far north): King Abdullah Gate & Wings =================
  {
    id: 'gate-100',
    number: '100',
    nameAr: 'باب الملك عبدالله بن عبدالعزيز',
    nameEn: 'King Abdullah Gate',
    direction: 'expansion',
    isMajor: true,
    position: [0, 0, -155],
    exteriorCamera: [0, 22, -184],
    interiorWalkPoint: [0, 2.4, -124],
    leadsTo: 'expansion',
    descriptionAr: 'البوابة المركزية العملاقة للتوسعة السعودية الثالثة في أقصى الشمال، تحيط بها المآذن الشاهقة والقباب الكبرى وتؤدي إلى صحن التوسعة ثم إلى الكعبة.',
    descriptionEn: 'The monumental central portal of the 3rd Saudi Expansion at the far north, leading through the grand prayer halls straight toward the Mataf.',
  },
  {
    id: 'gate-104',
    number: '104',
    nameAr: 'باب التوسعة 104 (الشمال الشرقي)',
    nameEn: 'Expansion Gate 104',
    direction: 'expansion',
    position: [30, 0, -150],
    exteriorCamera: [36, 15, -176],
    interiorWalkPoint: [26, 2.4, -122],
    leadsTo: 'expansion',
    descriptionAr: 'من بوابات التوسعة الثالثة في الجناح الشمالي الشرقي.',
    descriptionEn: 'Northeastern wing entrance of the 3rd Saudi Expansion.',
  },
  {
    id: 'gate-119',
    number: '119',
    nameAr: 'باب التوسعة 119',
    nameEn: 'Expansion Gate 119',
    direction: 'expansion',
    position: [56, 0, -86],
    exteriorCamera: [86, 15, -86],
    interiorWalkPoint: [38, 2.4, -80],
    leadsTo: 'expansion',
    descriptionAr: 'مدخل شرقي جانبي إلى أدوار التوسعة السعودية الثالثة والسلالم الكهربائية.',
    descriptionEn: 'Side eastern entry to the 3rd Expansion floors and escalators.',
  },
  {
    id: 'gate-142',
    number: '142',
    nameAr: 'باب التوسعة 142 (الشمال الغربي)',
    nameEn: 'Expansion Gate 142',
    direction: 'expansion',
    position: [-30, 0, -150],
    exteriorCamera: [-36, 15, -176],
    interiorWalkPoint: [-26, 2.4, -122],
    leadsTo: 'expansion',
    descriptionAr: 'بوابة كبرى في الجناح الشمالي الغربي للتوسعة السعودية الثالثة.',
    descriptionEn: 'Major northwestern wing portal of the 3rd Saudi Expansion.',
  },
  {
    id: 'gate-160',
    number: '160',
    nameAr: 'باب التوسعة 160',
    nameEn: 'Expansion Gate 160',
    direction: 'expansion',
    position: [-76, 0, -86],
    exteriorCamera: [-104, 15, -86],
    interiorWalkPoint: [-44, 2.4, -80],
    leadsTo: 'expansion',
    descriptionAr: 'مدخل غربي جانبي إلى صحن التوسعة الثالثة ومناطق السلالم والمصاعد.',
    descriptionEn: 'Side western entry to the 3rd Expansion prayer halls and escalators.',
  },

  // ================= WEST SIDE (-X): Al-Umrah Gate -> King Fahd Gate -> Farewell Gate =================
  {
    id: 'gate-62',
    number: '62',
    nameAr: 'باب العمرة',
    nameEn: 'Bab Al-Umrah',
    direction: 'west',
    isMajor: true,
    position: [-54, 0, -34],
    exteriorCamera: [-86, 14, -44],
    interiorWalkPoint: [-30, 2.4, -18],
    leadsTo: 'mataf',
    descriptionAr: 'من أعرق أبواب الجهة الشمالية الغربية ومميز بمآذنه التوأمية؛ يفضّل المعتمرون الدخول منه إلى الركن الشامي والمطاف.',
    descriptionEn: 'Historic northwestern portal with twin minarets, traditionally favored by Umrah pilgrims entering toward the Levantine corner and Mataf.',
  },
  {
    id: 'gate-70',
    number: '70',
    nameAr: 'باب أحد',
    nameEn: 'Bab Uhud',
    direction: 'west',
    position: [-63.5, 0, -6],
    exteriorCamera: [-90, 12, -6],
    interiorWalkPoint: [-34, 2.4, -4],
    leadsTo: 'mataf',
    descriptionAr: 'باب في الواجهة الغربية بين باب العمرة وباب الملك فهد.',
    descriptionEn: 'Western facade gate situated between Bab Al-Umrah and King Fahd Gate.',
  },
  {
    id: 'gate-79',
    number: '79',
    nameAr: 'باب الملك فهد',
    nameEn: 'King Fahd Gate',
    direction: 'west',
    isMajor: true,
    position: [-86, 0, 24],
    exteriorCamera: [-114, 16, 30],
    interiorWalkPoint: [-32, 2.4, 14],
    leadsTo: 'mataf',
    descriptionAr: 'أكبر بوابات الواجهة الغربية بمآذنه الشاهقة وقبابه المهيبة، يربط توسعة الملك فهد وساحات جبل عمر مباشرة بصحن المطاف.',
    descriptionEn: 'The grandest western portal with towering minarets, linking the King Fahd Expansion and Jabal Omar plaza straight to the Mataf.',
  },
  {
    id: 'gate-88',
    number: '88',
    nameAr: 'باب إبراهيم',
    nameEn: 'Bab Ibrahim',
    direction: 'west',
    isMajor: true,
    position: [-60, 0, 68],
    exteriorCamera: [-76, 14, 92],
    interiorWalkPoint: [-24, 2.4, 28],
    leadsTo: 'mataf',
    descriptionAr: 'باب تاريخي في الركن الجنوبي الغربي يقابل الركن اليماني للكعبة المشرفة.',
    descriptionEn: 'Historic southwestern gate facing toward the Yemeni Corner of the Kaaba.',
  },
];

export type TourRitualMode =
  | 'arrival'
  | 'gate-entry'
  | 'black-stone'
  | 'tawaf-7'
  | 'maqam-prayer'
  | 'zamzam'
  | 'safa-dua'
  | 'sai-7'
  | 'marwah-tahallul';

export type RitualOverlayMode = 'none' | 'tawaf' | 'sai' | 'both';

export interface TourStop3D {
  id: string;
  stepNumber: number;
  phaseAr: string;
  phaseEn: string;
  titleAr: string;
  titleEn: string;
  landmarkId?: string;
  gateId?: string;
  ritualMode: TourRitualMode;
  overlay: RitualOverlayMode;
  durationSec: number;
  tipAr: string;
  tipEn: string;
  detailAr: string;
  detailEn: string;
  duaAr?: string;
  duaEn?: string;
}

export const UMRAH_3D_TOUR_STOPS: TourStop3D[] = [
  {
    id: 'tour-ihram',
    stepNumber: 1,
    phaseAr: '١. الإحرام أمام باب الحرم',
    phaseEn: '1. Ihram at the Haram Gate',
    titleAr: '1. الإحرام والنية أمام باب المسجد الحرام',
    titleEn: '1. Ihram & Intention at the Haram Gate',
    landmarkId: 'exterior-overview',
    ritualMode: 'arrival',
    overlay: 'none',
    durationSec: 5,
    tipAr: 'البدء مباشرة من أمام باب الحرم المقابل للمعلم المختار مع النية والتلبية للدخول.',
    tipEn: 'Begin directly in front of the selected landmark gate with Ihram intention and Talbiyah.',
    detailAr:
      'ينوي المعتمر العمرة من الميقات قائلاً: «لَبَّيْكَ اللَّهُمَّ عُمْرَةً»، ويقف أمام باب الحرم المقابل للمعلم المختار مُلبياً ومستعداً للدخول وبدء المناسك.',
    detailEn:
      'Make intention for Umrah at the Miqat ("Labbayka Allahumma Umrah") and begin reciting Talbiyah directly in front of the selected Haram gate before entering.',
    duaAr: '«لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ، لَبَّيْكَ لا شَرِيكَ لَكَ لَبَّيْكَ، إِنَّ الحَمْدَ وَالنِّعْمَةَ لَكَ وَالمُلْكَ، لا شَرِيكَ لَكَ»',
    duaEn: '"Here I am O Allah, here I am..."',
  },
  {
    id: 'tour-enter-gate',
    stepNumber: 2,
    phaseAr: '٢. دخول المسجد الحرام',
    phaseEn: '2. Entering the Haram',
    titleAr: '2. الدخول من باب الملك فهد (79) نحو المطاف',
    titleEn: '2. Entering via King Fahd Gate (79)',
    gateId: 'gate-79',
    ritualMode: 'gate-entry',
    overlay: 'none',
    durationSec: 6,
    tipAr: 'شاهد المعتمر يدخل بالقدم اليمنى عابراً الأروقة المقوّسة متجهاً إلى صحن المطاف.',
    tipEn: 'Watch the pilgrim enter with the right foot through the arched colonnades toward the Mataf.',
    detailAr:
      'يُستحب تقديم القدم اليمنى عند دخول المسجد الحرام وقطع التلبية عند رؤية الكعبة المشرفة، والاتجاه بهدوء وسكينة نحو صحن الطواف.',
    detailEn:
      'Step in with the right foot reciting the Mosque entry dua and pause the Talbiyah upon seeing the Holy Kaaba.',
    duaAr: '«بِسْمِ اللَّهِ وَالصَّلاةُ وَالسَّلامُ عَلَى رَسُولِ اللَّهِ، اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ»',
    duaEn: '"In the name of Allah... O Allah, open for me the gates of Your mercy."',
  },
  {
    id: 'tour-black-stone',
    stepNumber: 3,
    phaseAr: '٣. استلام الحجر الأسود',
    phaseEn: '3. Black Stone Start',
    titleAr: '3. محاذاة الحجر الأسود وبداية الطواف (الاضطباع)',
    titleEn: '3. Aligning with the Black Stone & Idtiba',
    landmarkId: 'black-stone',
    ritualMode: 'black-stone',
    overlay: 'tawaf',
    durationSec: 7,
    tipAr: 'يضطبع الرجل (يكشف الكتف الأيمن) ويستقبل الحجر الأسود لبدء الشوط الأول.',
    tipEn: 'Men uncover the right shoulder (Idtiba) and face the Black Stone to start.',
    detailAr:
      'يقف المعتمر محاذياً للحجر الأسود، يستلمه إن تيسر دون زحام، وإلا يشير إليه بيده اليمنى قائلاً هذا الذكر.',
    detailEn:
      'Stand aligned with the Black Stone corner, touch/kiss if clear or raise your hands toward it reciting this supplication.',
    duaAr:
      'بِسْمِ اللهِ، وَاللهُ أَكْبَرُ، اللَّهُمَّ إِيمَانًا بِكَ، وَتَصْدِيقًا بِكِتَابِكَ، وَوَفَاءً بِعَهْدِكَ، وَاتِّبَاعًا لِسُنَّةِ نَبِيِّكَ مُحَمَّدٍ صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ.',
    duaEn:
      '"In the name of Allah, and Allah is the Greatest. O Allah, out of faith in You, belief in Your Book, fulfillment of Your covenant, and following the Sunnah of Your Prophet Muhammad ﷺ."',
  },
  {
    id: 'tour-tawaf-7',
    stepNumber: 4,
    phaseAr: '٤. الطواف ٧ أشواط',
    phaseEn: '4. 7 Tawaf Circuits',
    titleAr: '4. أشواط الطواف السبعة حول الكعبة (خارج الحِجر)',
    titleEn: '4. Performing the 7 Tawaf Circuits around the Kaaba',
    landmarkId: 'kaaba',
    ritualMode: 'tawaf-7',
    overlay: 'tawaf',
    durationSec: 197,
    tipAr: 'مسار الـ 7 أشواط مرسوم بالكامل حول الكعبة وخارج حِجر إسماعيل؛ رَمَلٌ في الأشواط ٣ الأولى.',
    tipEn: 'All 7 counter-clockwise circuits are drawn around the Kaaba outside Hijr Ismail (Ramal in laps 1-3).',
    detailAr:
      'يطوف 7 أشواط كاملة عكس عقارب الساعة والكعبة عن يساره، مع الرمل (إسراع المشي) للرجال في الأشواط الثلاثة الأولى، والمرور خارج حِجر إسماعيل، واستلام الركن اليماني.',
    detailEn:
      'Complete 7 counter-clockwise circuits keeping the Kaaba on your left and walking outside Hijr Ismail. Men walk briskly (Ramal) in the first 3 circuits.',
    duaAr: 'بين الركن اليماني والحجر الأسود: ﴿ رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ ﴾',
    duaEn: '"Our Lord, give us good in this world and good in the Hereafter and protect us from the Fire."',
  },
  {
    id: 'tour-maqam',
    stepNumber: 5,
    phaseAr: '٥. ركعتا الطواف',
    phaseEn: '5. Prayer at Maqam Ibrahim',
    titleAr: '5. صلاة ركعتين خلف مقام إبراهيم عليه السلام',
    titleEn: '5. Two Rak\'ahs behind Maqam Ibrahim',
    landmarkId: 'maqam-ibrahim',
    ritualMode: 'maqam-prayer',
    overlay: 'none',
    durationSec: 34,
    tipAr: 'بعد إتمام الشوط السابع يغطي الرجل كتفه الأيمن ويتقدم إلى ما بعد خطوط الطواف خلف مقام إبراهيم بعيداً عن الطائفين ليصلي ركعتين باتجاه الكعبة.',
    tipEn: 'After the 7th circuit, cover the right shoulder and pray two rak\'ahs behind Maqam Ibrahim beyond the Tawaf lines, away from circumambulators.',
    detailAr:
      'يُصلي المعتمر ركعتين خفيفتين خلف مقام إبراهيم بعد خطوط الطواف وبعيداً عن مسار الطائفين (أو في أي موضع من الحرم)، يقرأ في الأولى بالكافرون وفي الثانية بالإخلاص.',
    detailEn:
      'Pray two brief rak\'ahs behind Maqam Ibrahim beyond the Tawaf circuits and away from circumambulators, reciting Surah Al-Kafirun and Al-Ikhlas.',
    duaAr: '﴿ وَاتَّخِذُوا مِن مَّقَامِ إِبْرَاهِيمَ مُصَلًّى ﴾',
    duaEn: '"And take the standing place of Ibrahim as a place of prayer."',
  },
  {
    id: 'tour-zamzam',
    stepNumber: 6,
    phaseAr: '٦. الشرب من زمزم',
    phaseEn: '6. Drinking Zamzam',
    titleAr: '6. الشرب من ماء زمزم المبارك والدعاء',
    titleEn: '6. Drinking Zamzam Water & Supplication',
    landmarkId: 'zamzam',
    ritualMode: 'zamzam',
    overlay: 'none',
    durationSec: 13,
    tipAr: 'يتجه إلى إحدى حنفيات أو كولمنات ماء زمزم القريبة فيتضلع منه ويدعو، ثم يسلك المسار نحو جبل الصفا في المسعى.',
    tipEn: 'Move to a nearby Zamzam drinking station/cooler to drink and supplicate, then follow the path east toward Mount Safa.',
    detailAr:
      'ماء زمزم لما شُرب له؛ يتوجه المعتمر إلى مشارب وحافظات زمزم القريبة فيتضلع من مائها مع الدعاء بالعلم النافع والرزق الواسع والشفاء، ثم يتجه عبر الممر الموضّح إلى جبل الصفا لبدء السعي.',
    detailEn:
      'Head to the nearby Zamzam drinking stations/coolers to drink abundantly while making dua, then follow the illuminated route east into Al-Mas\'a toward Mount Safa to begin Sa\'i.',
    duaAr: '«اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْماً نَافِعاً، وَرِزْقاً وَاسِعاً، وَشِفَاءً مِنْ كُلِّ دَاءٍ»',
    duaEn: '"O Allah, I ask You for beneficial knowledge, abundant provision, and healing from every ailment."',
  },
  {
    id: 'tour-safa-start',
    stepNumber: 7,
    phaseAr: '٧. الوقوف على الصفا',
    phaseEn: '7. Ascending Mount Safa',
    titleAr: '7. الدخول إلى جبل الصفا واستقبال الكعبة لبدء السعي',
    titleEn: '7. Entering Mount Safa & Facing the Kaaba',
    landmarkId: 'safa-mount',
    ritualMode: 'safa-dua',
    overlay: 'sai',
    durationSec: 8,
    tipAr: 'داخل منصة جبل الصفا؛ يستقبل الكعبة ويرفع يديه ويكبّر ويهلّل ويدعو ثلاث مرات قبل الانطلاق.',
    tipEn: 'Inside Mount Safa gallery: face the Kaaba, raise hands, praise Allah & supplicate 3 times.',
    detailAr:
      'عند الدنو من الصفا أول مرة يقرأ: ﴿إِنَّ الصَّفَا وَالْمَرْوَةَ مِن شَعَائِرِ اللَّهِ...﴾ ثم يرقى عليه مستقبلاً الكعبة فيقول هذا الذكر ثلاث مرات ويدعو بينها.',
    detailEn:
      'Upon approaching Safa for the first time recite Ayah 2:158, then face the Qiblah, declare Allah\'s greatness and recite this dhikr three times with dua.',
    duaAr:
      'اللهُ أَكْبَرُ، اللهُ أَكْبَرُ، اللهُ أَكْبَرُ، لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ، أَنْجَزَ وَعْدَهُ، وَنَصَرَ عَبْدَهُ، وَهَزَمَ الْأَحْزَابَ وَحْدَهُ.',
    duaEn:
      '"Allahu Akbar (3x). There is no god worthy of worship except Allah alone, with no partner; to Him belongs dominion and praise, and He is over all things Omnipotent..." (3 times)',
  },
  {
    id: 'tour-sai-7',
    stepNumber: 8,
    phaseAr: '٨. السعي ٧ أشواط',
    phaseEn: '8. 7 Laps of Sa\'i',
    titleAr: '8. الأشواط السبعة بين الصفا والمروة والميلين الأخضرين',
    titleEn: '8. Performing 7 Sa\'i Laps inside Al-Mas\'a',
    landmarkId: 'safa-marwah',
    ritualMode: 'sai-7',
    overlay: 'sai',
    durationSec: 252,
    tipAr: 'منظور علوي شامل للمسعى ومساراته السبعة: يهرول بين الميلين الأخضرين في النصف الأول (جهة الصفا) ويتوقف عند الصفا والمروة في كل شوط للذكر ثلاث مرات.',
    tipEn: 'Full overhead view of the 7 Sa\'i lanes: brisk pace between the green markers in the Safa half, stopping at Safa & Marwah on every lap for the 3x dhikr.',
    detailAr:
      'من الصفا إلى المروة شوط، ومن المروة إلى الصفا شوط، فيُتم 7 أشواط. يهرول الرجل بين الميلين الأخضرين الواقعين في النصف الأول من المسعى جهة الصفا ويدعو أثناء السعي، ويتوقف عند بلوغ الصفا والمروة في كل شوط للذكر ثلاث مرات.',
    detailEn:
      'Safa to Marwah is 1 lap and Marwah to Safa is 1 lap (total 7). Men jog briskly between the green lights located in the first half toward Safa and stop upon reaching Safa and Marwah on each lap to recite the dhikr three times.',
    duaAr: 'أدعية وأذكار مستحبة',
    duaEn: 'Recommended Supplications & Remembrance',
  },
  {
    id: 'tour-marwah-tahallul',
    stepNumber: 9,
    phaseAr: '٩. المروة والتحلل',
    phaseEn: '9. Marwah & Tahallul',
    titleAr: '9. بلوغ جبل المروة وإتمام السعي والتحلل (الحلق أو التقصير)',
    titleEn: '9. Completing Sa\'i at Marwah & Tahallul',
    landmarkId: 'marwah-mount',
    ritualMode: 'marwah-tahallul',
    overlay: 'none',
    durationSec: 32,
    tipAr: 'بعد إتمام الشوط السابع والدعاء على المروة، يتحلل الرجل في محل الحلاقة (والحلق أفضل له)، أما المرأة فتتحلل بتقصير قدر أنملة من شعرها في موضعٍ ساتر بعيداً عن محال الحلاقة.',
    tipEn: 'After completing the 7th lap and dua at Marwah, men head to a barber shop (shaving is preferable), while women perform Tahallul privately by trimming a fingertip length of their hair away from men’s barber shops.',
    detailAr:
      'يقف على المروة مستقبلاً القبلة يقول الذكر ثلاث مرات ويدعو، ثم يتحلل: فالرجل يتجه إلى محل الحلاقة في الساحة الخارجية (والحلق بالموسى أفضل أو التقصير من جميع الرأس)، أما المرأة فتبقى في موضعٍ ساتر هادئ بعيداً عن محال الحلاقة وتقصّر قدر أنملة (١–٢ سم) من أطراف شعرها.',
    detailEn:
      'Face the Kaaba at Marwah reciting the dhikr three times, then complete Tahallul: men visit the exterior plaza barber shop (full shaving is best or even trimming across the head), while women remain in a private modest area away from barber shops and trim a fingertip length (~1–2 cm) from the hair ends.',
    duaAr:
      'اللهُ أَكْبَرُ، اللهُ أَكْبَرُ، اللهُ أَكْبَرُ، لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ، أَنْجَزَ وَعْدَهُ، وَنَصَرَ عَبْدَهُ، وَهَزَمَ الْأَحْزَابَ وَحْدَهُ.',
    duaEn:
      '"Allahu Akbar (3x). There is no god worthy of worship except Allah alone... He fulfilled His promise, gave victory to His servant, and defeated the confederates alone." (3 times)',
  },
];

export interface KaabaInteriorHotspot {
  id: string;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  position: [number, number, number];
}

export const KAABA_INTERIOR_HOTSPOTS: KaabaInteriorHotspot[] = [
  {
    id: 'interior-columns',
    titleAr: 'الأعمدة الخشبية الثلاثة',
    titleEn: 'The Three Teak Columns',
    subtitleAr: 'حاملة سقف الكعبة المشرفة',
    subtitleEn: 'Central structural columns of the Kaaba',
    descriptionAr:
      'ثلاثة أعمدة أسطوانية من خشب الساج البورمي تتوسط الكعبة على صف مستقيم، تزينها قواعد خشبية محفورة ومخددات سفلية وأطواق وتيجان مذهّبة، ويعود أصل وضعها إلى الصحابي عبد الله بن الزبير رضي الله عنهما وجُدِّدت في عهد الملك فهد.',
    descriptionEn:
      'Three monumental Burmese teakwood columns standing in a straight line down the center of the Kaaba on carved pedestals with fluted bases and gilded collars, originally placed by Abdullah ibn al-Zubayr (RA).',
    position: [0, 3.25, 0],
  },
  {
    id: 'interior-qandils',
    titleAr: 'القناديل والبواخر المعلقة',
    titleEn: 'Hanging Qandils & Historic Vessels',
    subtitleAr: 'هدايا الملوك والسلاطين عبر العصور',
    subtitleEn: 'Antique gold, silver & copper vessels',
    descriptionAr:
      'مجموعة من البواخر والأواني والقناديل الأثرية المصنوعة من النحاس والفضة والذهب المزخرفة بآيات قرآنية، معلقة على حامل معدني يمتد بين الأعمدة الثلاثة عبر العصور.',
    descriptionEn:
      'Antique copper, silver, and gold censers, ewers, and lanterns engraved with Quranic verses, suspended along the horizontal bar spanning the three teak columns.',
    position: [0, 6.25, -1.65],
  },
  {
    id: 'interior-chest',
    titleAr: 'صندوق الطيب والبخور',
    titleEn: 'Incense & Perfume Chest',
    subtitleAr: 'خزانة العطور النادرة والأواني',
    subtitleEn: 'Octagonal marble-topped fragrance chest',
    descriptionAr:
      'صندوق رخامي أبيض مثمّن الزوايا يعلوه رخام أخضر ومبخرة نحاسية وقوارير الطيب والبخور والعود والمسك التي تُطيَّب وتُبخَّر بها الكعبة المشرفة من الداخل.',
    descriptionEn:
      'The signature white chamfered chest with a dark-green marble top holding rare oud, musk, incense bowls, and perfume flasks used to fragrance the interior of the Sacred House.',
    position: [0.55, 1.38, 1.62],
  },
  {
    id: 'interior-prophet-prayer',
    titleAr: 'موضع صلاة النبي ﷺ',
    titleEn: 'Prophet’s ﷺ Prayer Spot',
    subtitleAr: 'البلاطة الرخامية الخضراء مقابل الباب',
    subtitleEn: 'Rounded green marble slab opposite the Door',
    descriptionAr:
      'بلاطة رخامية مميزة ذات طرف مقوّس ولون أخضر فاتح على أرضية الكعبة المقابلة للباب، تُشير إلى الموضع الذي صلى فيه النبي محمد ﷺ داخل البيت الحرام يوم فتح مكة.',
    descriptionEn:
      'A distinctive rounded pale-green marble floor slab opposite the Kaaba door along the western wall, marking the spot where Prophet Muhammad ﷺ prayed on the Conquest of Makkah.',
    position: [-4.85, 0.45, -0.55],
  },
  {
    id: 'interior-bab-tawbah',
    titleAr: 'باب التوبة والأحجار المنقوشة',
    titleEn: 'Bab al-Tawbah & Commemorative Stones',
    subtitleAr: 'الركن الشامي — مدخل سطح الكعبة',
    subtitleEn: 'Shami corner — Stairwell door & tablets',
    descriptionAr:
      'باب التوبة المذهّب بمزلاجه الأفقي وشمسيتيه في الركن الشامي يؤدي إلى سطح الكعبة المشرفة، وتجاوره على الجدران عشرة أحجار ولوحات رخامية منقوشة بأسماء الخلفاء والملوك الذين عمّروا الكعبة.',
    descriptionEn:
      'The gilded Bab al-Tawbah with its twin sunburst medallions and horizontal latch leading to the Kaaba roof, flanked across the walls by 10 carved tablets naming rulers who restored the Kaaba.',
    position: [-2.72, 1.85, -6.1],
  },
  {
    id: 'interior-kiswah',
    titleAr: 'الكسوة الداخلية',
    titleEn: 'Interior Emerald Silk Kiswah',
    subtitleAr: 'الستارة الخضراء والسقف',
    subtitleEn: 'Emerald chevron silk & calligraphy',
    descriptionAr:
      'كسوة من الحرير الأخضر المنقوش تغطي النصف العلوي من الجدران الأربعة والسقف، مطرزة بعبارات التوحيد والتسبيح: «لا إله إلا الله محمد رسول الله» و«يا حنّان يا منّان».',
    descriptionEn:
      'Woven emerald-green chevron silk drapery covering the upper walls and ceiling, embroidered with delicate bands and medallions bearing the Shahadah and praises of Allah.',
    position: [-5.15, 6.4, 1.9],
  },
];


