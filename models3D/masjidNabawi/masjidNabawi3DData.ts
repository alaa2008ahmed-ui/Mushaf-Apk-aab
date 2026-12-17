export type NabawiGateDirection = 'west' | 'north' | 'east' | 'south';

export interface NabawiLandmarkInfo {
  id: string;
  nameAr: string;
  nameEn: string;
  subtitleAr: string;
  subtitleEn: string;
  /** World focus point [x, y, z] for projected 3D pin */
  position: [number, number, number];
  /** Optimal camera position [x, y, z] when gliding to this landmark */
  cameraOffset: [number, number, number];
  /** Optimal orbit target [x, y, z] when gliding to this landmark */
  targetOffset: [number, number, number];
  descriptionAr: string;
  descriptionEn: string;
  infoSectionsAr?: Array<{ label: string; text: string }>;
  infoSectionsEn?: Array<{ label: string; text: string }>;
  ritualNoteAr?: string;
  ritualNoteEn?: string;
  /** Suggested walk entry point if user switches to Walk Mode while inspecting */
  walkEntry?: { pos: [number, number, number]; yaw: number };
}

export interface NabawiGateInfo {
  id: string;
  number: string;
  nameAr: string;
  nameEn: string;
  direction: NabawiGateDirection;
  position: [number, number, number];
  rotY: number;
  width: number;
  exteriorCamera: [number, number, number];
  interiorWalkPoint: [number, number, number];
  descriptionAr: string;
  descriptionEn: string;
  isMain?: boolean;
  isWomen?: boolean;
  isAccessible?: boolean;
}

export interface NabawiPlazaGateSpec {
  number: string;
  direction: NabawiGateDirection;
  x: number;
  z: number;
  rotY: number;
  width: number;
  labelAr: string;
  labelEn: string;
  isWomen?: boolean;
  isAccessible?: boolean;
}

export interface NabawiMinaretSpec {
  id: string;
  nameAr: string;
  nameEn: string;
  x: number;
  z: number;
  height: number;
  tier: 'historic' | 'expansion';
}

export interface RawdahPillarSpec {
  id: string;
  nameAr: string;
  nameEn: string;
  x: number;
  z: number;
  noteAr: string;
  noteEn: string;
}

/**
 * Spatial coordinate convention (Main Mosque centered at [0, 0, 0]):
 * +Z = South (القبلة — جهة مكة المكرمة) -> Qiblah wall at z = +62
 * -Z = North (التوسعة الشمالية — باب الملك فهد) -> North facade at z = -62
 * +X = East (البقيع — باب البقيع، الحجرة النبوية، القبة الخضراء) -> East facade at x = +86
 * -X = West (باب السلام، جهة قباء) -> West facade at x = -86
 *
 * Inside the historic southeastern zone (facing South/+Z toward Qiblah: Left=+X, Right=-X):
 * - Al-Hujrah al-Nabawiyyah & Green Dome sit on the Left/East at x: [28..44], z: [36..52]
 * - Al-Muwajahah al-Sharifah runs along South face of Hujrah (z = 52.1) overlooking red visitor corridor
 * - Al-Rawdah al-Sharifah (Green Carpet) spans cleanly between Hujrah (left, x=27.8) and western edge (x=11.2): x: [11.2..27.8], z: [36..59.9]
 * - Al-Mihrab al-Nabawi sits centered flush in the Qiblah wall at [19.6, 0, 59.8], Al-Minbar al-Sharif directly on its right flush with Qiblah wall at [16.0, 0, 58.7]
 */
export const NABAWI_DIMENSIONS = {
  mosqueHalfW: 86,
  mosqueHalfD: 62,
  roofHeight: 12.6,
  parapetHeight: 14.4,
  floorY: 0.28,
  plazaHalfW: 170,
  plazaHalfD: 142,
  plazaCenterZ: -6,
  fenceWestX: -169.2,
  fenceEastX: 169.2,
  fenceNorthZ: -147.2,
  fenceSouthZ: 135.2,
  // Hujrah al-Nabawiyyah (Sacred Chamber) in SE historic section
  hujrahCenterX: 36,
  hujrahCenterZ: 44,
  hujrahHalfW: 8.0,
  hujrahHalfD: 8.0,
  hujrahHeight: 9.8,
  // Green Dome rises directly above the Sacred Chamber roof
  greenDomeX: 36,
  greenDomeZ: 44,
  // Rawdah al-Sharifah strictly between Minbar (right, x=11.2) and Hujrah (left, x=27.8) up to Qiblah wall
  rawdahMinX: 11.2,
  rawdahMaxX: 27.8,
  rawdahMinZ: 36.0,
  rawdahMaxZ: 59.9,
  // Internal courtyards hosting the 27 Sliding Domes (3 grids x 9 domes = 27)
  baySpacingX: 10,
  baySpacingZ: 10,
};

/**
 * Clockwise 20-vertex stepped footprint polygon of Al-Masjid an-Nabawi [x, z]:
 * - Projecting North Royal King Fahd Wing (z: -66..-56, x: -26..+26)
 * - Stepped NW/NE Expansion shoulders (z: -56..-46, x: -76..+76)
 * - Wide West/Central/East Expansion Wings (z: -46..+26, x: -86..+86)
 * - Stepped Historic / First-Saudi Southern Wings (z: +26..+56, x: -66..+66)
 * - Historic Ottoman Qiblah projection (z: +56..+62, x: -46..+56)
 */
export const NABAWI_FOOTPRINT_POLYGON: ReadonlyArray<[number, number]> = [
  [-29.5, -66],
  [29.5, -66],
  [29.5, -56],
  [76, -56],
  [76, -46],
  [86, -46],
  [86, 26],
  [66, 26],
  [66, 62],
  [-66, 62],
  [-66, 26],
  [-86, 26],
  [-86, -46],
  [-76, -46],
  [-76, -56],
  [-29.5, -56],
];

const isPointInRawNabawiFootprint = (x: number, z: number): boolean => {
  if (z >= -66 && z <= -56 && Math.abs(x) <= 29.5) return true;
  if (z >= -56 && z <= -46 && Math.abs(x) <= 76) return true;
  if (z >= -46 && z <= 26 && Math.abs(x) <= 86) return true;
  if (z >= 26 && z <= 62 && Math.abs(x) <= 66) return true;
  return false;
};

export function isInsideNabawiFootprint(x: number, z: number, margin = 0): boolean {
  if (margin === 0) return isPointInRawNabawiFootprint(x, z);
  if (margin > 0) {
    return (
      (z >= -66 - margin && z <= -56 + margin && Math.abs(x) <= 29.5 + margin) ||
      (z >= -56 - margin && z <= -46 + margin && Math.abs(x) <= 76 + margin) ||
      (z >= -46 - margin && z <= 26 + margin && Math.abs(x) <= 86 + margin) ||
      (z >= 26 - margin && z <= 62 + margin && Math.abs(x) <= 66 + margin)
    );
  }
  const pad = -margin;
  return (
    isPointInRawNabawiFootprint(x - pad, z - pad) &&
    isPointInRawNabawiFootprint(x + pad, z - pad) &&
    isPointInRawFootprintY(x, z, pad)
  );
}

const isPointInRawFootprintY = (x: number, z: number, pad: number): boolean =>
  isPointInRawNabawiFootprint(x - pad, z + pad) && isPointInRawNabawiFootprint(x + pad, z + pad);

export const NABAWI_GATES: NabawiGateInfo[] = [
  {
    id: 'bab-al-salam',
    number: '1',
    nameAr: 'باب السلام',
    nameEn: 'Bab al-Salam',
    direction: 'west',
    position: [-66.2, 0, 47],
    rotY: Math.PI / 2,
    width: 12.8,
    isMain: true,
    isAccessible: true,
    exteriorCamera: [-108, 32, 52],
    interiorWalkPoint: [-51.5, 0.3, 47],
    descriptionAr:
      'من أشهر وأقدم أبواب المسجد النبوي في الجهة الغربية الجنوبية، يدخل منه الزائر متجهاً شرقاً عبر الرواق القبلي نحو الروضة الشريفة والمواجهة الشريفة للسلام على النبي ﷺ وصاحبيه.',
    descriptionEn:
      'One of the oldest and most famous gates on the recessed southwestern facade. Visitors enter from here heading east along the Qiblah corridor toward Al-Rawdah and Al-Muwajahah al-Sharifah.',
  },
  {
    id: 'bab-abu-bakr',
    number: '2',
    nameAr: 'باب أبي بكر الصديق',
    nameEn: 'Bab Abu Bakr al-Siddiq',
    direction: 'west',
    position: [-66.2, 0, 32.5],
    rotY: Math.PI / 2,
    width: 9.0,
    exteriorCamera: [-104, 32, 32.5],
    interiorWalkPoint: [-51.5, 0.3, 32.5],
    descriptionAr:
      'باب رقم ٢ في الجهة الغربية يلي باب السلام شمالاً على الجناح الجنوبي، يُيسر تفويج المصلين نحو القسم الغربي الجنوبي والرواق الأوسط.',
    descriptionEn:
      'Gate #2 on the southwestern wing immediately north of Bab al-Salam, facilitating smooth entry toward the southwestern prayer halls.',
  },
  {
    id: 'bab-al-rahmah',
    number: '3',
    nameAr: 'باب الرحمة',
    nameEn: 'Bab al-Rahmah',
    direction: 'west',
    position: [-86.2, 0, 13.5],
    rotY: Math.PI / 2,
    width: 12.2,
    isMain: true,
    isAccessible: true,
    exteriorCamera: [-126, 33, 13.5],
    interiorWalkPoint: [-72, 0.3, 13.5],
    descriptionAr:
      'باب الرحمة رقم ٣ من البوابات الغربية الرئيسية الكبرى، يفتح على الممر العرضي الأوسط ومزود بمسار ميسّر لكبار السن وذوي الاحتياجات الخاصة.',
    descriptionEn:
      'Monumental Bab al-Rahmah (#3) on the western expansion facade opening onto the central transversal walkway with accessible routes.',
  },
  {
    id: 'bab-al-hijrah',
    number: '4',
    nameAr: 'باب الهجرة',
    nameEn: 'Bab al-Hijrah',
    direction: 'west',
    position: [-86.2, 0, -2],
    rotY: Math.PI / 2,
    width: 9.8,
    exteriorCamera: [-124, 33, -2],
    interiorWalkPoint: [-72, 0.3, -2],
    descriptionAr:
      'باب رقم ٤ في الجهة الغربية يواجه الساحات الغربية المظللة ويؤدي مباشرة إلى أروقة الفناء الغربي.',
    descriptionEn:
      'Gate #4 on the western facade facing the shaded western plazas and opening toward the western courtyard arcades.',
  },
  {
    id: 'bab-quba',
    number: '5',
    nameAr: 'باب قباء',
    nameEn: 'Bab Quba',
    direction: 'west',
    position: [-86.2, 0, -18],
    rotY: Math.PI / 2,
    width: 9.8,
    exteriorCamera: [-124, 33, -18],
    interiorWalkPoint: [-72, 0.3, -18],
    descriptionAr:
      'باب رقم ٥ على الواجهة الغربية، ينظم حركة الدخول نحو التوسعة الغربية الشمالية.',
    descriptionEn:
      'Gate #5 along the western facade organizing crowd flow into the northwestern expansion halls.',
  },
  {
    id: 'bab-al-malik-saud',
    number: '8',
    nameAr: 'باب الملك سعود',
    nameEn: 'King Saud Gate',
    direction: 'west',
    position: [-86.2, 0, -34],
    rotY: Math.PI / 2,
    width: 10.6,
    isWomen: true,
    isAccessible: true,
    exteriorCamera: [-126, 33, -34],
    interiorWalkPoint: [-72, 0.3, -34],
    descriptionAr:
      'من الأبواب الرئيسية في الواجهة الغربية الشمالية (رقم ٨)، يخدم مصليات النساء الغربية ومسارات ذوي الاحتياجات الخاصة.',
    descriptionEn:
      'Major northwestern gate (#8) serving the western women prayer sections and dedicated accessible pathways.',
  },
  {
    id: 'bab-umar',
    number: '15',
    nameAr: 'باب عمر بن الخطاب',
    nameEn: 'Bab Umar ibn al-Khattab',
    direction: 'north',
    position: [-58, 0, -56.2],
    rotY: 0,
    width: 10.8,
    isAccessible: true,
    exteriorCamera: [-58, 33, -98],
    interiorWalkPoint: [-58, 0.3, -44],
    descriptionAr:
      'باب رقم ١٥ في الواجهة الشمالية الغربية، يسهل دخول المصلين القادمين من الساحة الشمالية الغربية مع مسار ميسر للعربات.',
    descriptionEn:
      'Gate #15 on the northwestern facade providing organized access from the northern plazas with wheelchair-friendly paths.',
  },
  {
    id: 'bab-badr',
    number: '18',
    nameAr: 'باب بدر',
    nameEn: 'Bab Badr',
    direction: 'north',
    position: [-39, 0, -56.2],
    rotY: 0,
    width: 9.8,
    exteriorCamera: [-39, 33, -95],
    interiorWalkPoint: [-39, 0.3, -44],
    descriptionAr:
      'باب رقم ١٨ في الجهة الشمالية غربي بوابة الملك فهد، يخدم أفواج المصلين في المصليات الشمالية.',
    descriptionEn:
      'Gate #18 on the northern facade west of King Fahd Wing serving northern prayer hall visitors.',
  },
  {
    id: 'bab-al-malik-fahd',
    number: '21',
    nameAr: 'باب الملك فهد',
    nameEn: 'King Fahd Gate',
    direction: 'north',
    position: [0, 0, -66.2],
    rotY: 0,
    width: 22.8,
    isMain: true,
    isAccessible: true,
    exteriorCamera: [12, 36, -120],
    interiorWalkPoint: [0, 0.3, -44],
    descriptionAr:
      'البوابة الشمالية الرئيسية الكبرى البارزة في التوسعة السعودية الثانية، تتوسط الواجهة الشمالية بثلاثة أقواس شامخة وتُحاط بمئذنتين بارتفاع 104 أمتار وأفنية فسيحة.',
    descriptionEn:
      'The projecting monumental tripartite central northern gate of the Expansion, flanked by twin 104m minarets and opening directly onto the main northern prayer halls and shaded courtyards.',
  },
  {
    id: 'bab-uhud',
    number: '24',
    nameAr: 'باب أحد',
    nameEn: 'Bab Uhud',
    direction: 'north',
    position: [39, 0, -56.2],
    rotY: 0,
    width: 9.8,
    exteriorCamera: [39, 33, -95],
    interiorWalkPoint: [39, 0.3, -44],
    descriptionAr:
      'باب رقم ٢٤ في الواجهة الشمالية شرقي باب الملك فهد في اتجاه جبل أحد المبارك.',
    descriptionEn:
      'Gate #24 on the northern facade east of King Fahd Wing facing the direction of Mount Uhud.',
  },
  {
    id: 'bab-uthman',
    number: '27',
    nameAr: 'باب عثمان بن عفان',
    nameEn: 'Bab Uthman ibn Affan',
    direction: 'north',
    position: [58, 0, -56.2],
    rotY: 0,
    width: 10.8,
    isAccessible: true,
    exteriorCamera: [58, 33, -98],
    interiorWalkPoint: [58, 0.3, -44],
    descriptionAr:
      'باب رقم ٢٧ في الواجهة الشمالية الشرقية، يربط الساحة الشمالية الشرقية بالمصليات ومسارات ذوي الاحتياجات.',
    descriptionEn:
      'Gate #27 on the northeastern facade linking the outer plaza with accessible indoor prayer corridors.',
  },
  {
    id: 'bab-ali',
    number: '34',
    nameAr: 'باب علي بن أبي طالب',
    nameEn: 'Bab Ali ibn Abi Talib',
    direction: 'east',
    position: [86.2, 0, -34],
    rotY: -Math.PI / 2,
    width: 10.2,
    exteriorCamera: [126, 33, -34],
    interiorWalkPoint: [72, 0.3, -34],
    descriptionAr:
      'باب رقم ٣٤ في الواجهة الشرقية الشمالية لتفويج المصلين من الساحات الشرقية.',
    descriptionEn:
      'Gate #34 on the northeastern facade channeling worshippers arriving from the eastern shaded plazas.',
  },
  {
    id: 'bab-al-malik-abdulaziz',
    number: '37',
    nameAr: 'باب الملك عبدالعزيز',
    nameEn: 'King Abdulaziz Gate',
    direction: 'east',
    position: [86.2, 0, -18],
    rotY: -Math.PI / 2,
    width: 10.4,
    isAccessible: true,
    exteriorCamera: [126, 33, -18],
    interiorWalkPoint: [72, 0.3, -18],
    descriptionAr:
      'بوابة شرق المسجد النبوي (رقم ٣٧) المزودة بمسارات مهيأة لدخول المصلين وكبار السن وذوي الاحتياجات الخاصة.',
    descriptionEn:
      'Eastern entrance gate (#37) equipped with smooth accessible corridors for elderly visitors and wheelchair users.',
  },
  {
    id: 'bab-bilal',
    number: '38',
    nameAr: 'باب بلال بن رباح',
    nameEn: 'Bab Bilal ibn Rabah',
    direction: 'east',
    position: [86.2, 0, -2],
    rotY: -Math.PI / 2,
    width: 9.8,
    isWomen: true,
    isAccessible: true,
    exteriorCamera: [124, 33, -2],
    interiorWalkPoint: [72, 0.3, -2],
    descriptionAr:
      'باب رقم ٣٨ على الواجهة الشرقية بمحاذاة مصليات النساء الشرقية، مزود بلوحات إرشادية لدخول النساء وذوي الاحتياجات الخاصة.',
    descriptionEn:
      'Eastern gate (#38) alongside the eastern women prayer section with dedicated women & accessibility guidance.',
  },
  {
    id: 'bab-al-nisa',
    number: '39',
    nameAr: 'باب النساء',
    nameEn: "Bab al-Nisa'",
    direction: 'east',
    position: [86.2, 0, 13.5],
    rotY: -Math.PI / 2,
    width: 10.2,
    isWomen: true,
    isAccessible: true,
    exteriorCamera: [128, 33, 13.5],
    interiorWalkPoint: [68, 0.3, 13.5],
    descriptionAr:
      'البوابة التاريخية في الجهة الشرقية المخصصة لدخول النساء إلى المصليات الشرقية والروضة الشريفة، أُمر بتخصيصها في عهد عمر بن الخطاب رضي الله عنه.',
    descriptionEn:
      "Historic eastern gate dedicated for women's entry into the eastern prayer halls and organized visits to Al-Rawdah al-Sharifah.",
  },
  {
    id: 'bab-jibril',
    number: '40',
    nameAr: 'باب جبريل',
    nameEn: 'Bab Jibril',
    direction: 'east',
    position: [66.2, 0, 32.0],
    rotY: -Math.PI / 2,
    width: 6.8,
    isMain: true,
    exteriorCamera: [108, 32, 32.0],
    interiorWalkPoint: [51.5, 0.3, 32.0],
    descriptionAr:
      'من البوابات الرئيسية الكبرى في الجهة الشرقية الجنوبية بمحاذاة الحجرة النبوية، نُسب لوقوف جبريل عليه السلام عنده، ومنه كان يدخل النبي ﷺ إلى المسجد في كثير من الأحيان.',
    descriptionEn:
      'Monumental southeastern gate aligned parallel to the Sacred Chamber, named after Angel Jibril who used to wait near its ancient threshold.',
  },
  {
    id: 'bab-al-baqi',
    number: '41',
    nameAr: 'باب البقيع',
    nameEn: "Bab al-Baqi'",
    direction: 'east',
    position: [66.2, 0, 51.4],
    rotY: -Math.PI / 2,
    width: 7.2,
    isMain: true,
    exteriorCamera: [110, 32, 51.4],
    interiorWalkPoint: [51.5, 0.3, 51.4],
    descriptionAr:
      'البوابة الرئيسية الكبرى في الجهة الشرقية الجنوبية المقابلة لبقيع الغرقد، يخرج منها الزائر بعد السلام على النبي ﷺ وصاحبيه لزيارة مقبرة البقيع المباركة والدعاء لأهلها.',
    descriptionEn:
      "Monumental southeastern gate facing Al-Baqi' Cemetery, from which visitors exit after offering greetings at the Sacred Chamber to visit the blessed graveyard of Madinah's Companions.",
  },
];

/**
 * 35 Numbered Exterior Plaza Perimeter Gates (301–369) embedded along the surrounding fence
 * framing the shaded marble plazas, women's access corridors, and wheelchair ramps.
 */
export const NABAWI_PLAZA_PERIMETER_GATES: NabawiPlazaGateSpec[] = [
  // South Perimeter Fence (z = 135.2, East -> West: 301 .. 317)
  { number: '301', direction: 'south', x: 140, z: 135.2, rotY: Math.PI, width: 9.0, labelAr: 'خدمات ذوي الاحتياجات', labelEn: 'Accessibility Services', isAccessible: true },
  { number: '303', direction: 'south', x: 104, z: 135.2, rotY: Math.PI, width: 8.2, labelAr: 'الساحة الجنوبية', labelEn: 'South Plaza' },
  { number: '305', direction: 'south', x: 68, z: 135.2, rotY: Math.PI, width: 8.2, labelAr: 'محور البقيع والروضة', labelEn: "Baqi' & Rawdah Axis" },
  { number: '307', direction: 'south', x: 32, z: 135.2, rotY: Math.PI, width: 8.2, labelAr: 'الساحة القبلية', labelEn: 'Qiblah Plaza' },
  { number: '309', direction: 'south', x: 0, z: 135.2, rotY: Math.PI, width: 11.6, labelAr: 'المدخل الجنوبي الرئيسي', labelEn: 'Main South Entrance', isAccessible: true },
  { number: '311', direction: 'south', x: -34, z: 135.2, rotY: Math.PI, width: 8.2, labelAr: 'الساحة القبلية', labelEn: 'Qiblah Plaza' },
  { number: '313', direction: 'south', x: -70, z: 135.2, rotY: Math.PI, width: 8.2, labelAr: 'الجنوب الغربي', labelEn: 'Southwest Plaza' },
  { number: '315', direction: 'south', x: -106, z: 135.2, rotY: Math.PI, width: 8.2, labelAr: 'مسار باب السلام', labelEn: 'Bab al-Salam Route' },
  { number: '317', direction: 'south', x: -140, z: 135.2, rotY: Math.PI, width: 9.0, labelAr: 'مدخل ذوي الاحتياجات', labelEn: 'Accessible Entrance', isAccessible: true },

  // West Perimeter Fence (x = -169.2, South -> North: 319 .. 333)
  { number: '319', direction: 'west', x: -169.2, z: 106, rotY: Math.PI / 2, width: 8.2, labelAr: 'الساحة الغربية', labelEn: 'West Plaza' },
  { number: '321', direction: 'west', x: -169.2, z: 76, rotY: Math.PI / 2, width: 8.2, labelAr: 'الساحة الغربية', labelEn: 'West Plaza' },
  { number: '323', direction: 'west', x: -169.2, z: 46, rotY: Math.PI / 2, width: 11.6, labelAr: 'محور باب السلام', labelEn: 'Bab al-Salam Axis', isAccessible: true },
  { number: '325', direction: 'west', x: -169.2, z: 12, rotY: Math.PI / 2, width: 8.6, labelAr: 'محور باب الرحمة', labelEn: 'Bab al-Rahmah Axis' },
  { number: '327', direction: 'west', x: -169.2, z: -18, rotY: Math.PI / 2, width: 8.2, labelAr: 'الساحة الغربية', labelEn: 'West Plaza' },
  { number: '329', direction: 'west', x: -169.2, z: -48, rotY: Math.PI / 2, width: 9.0, labelAr: 'مدخل النساء الغربي', labelEn: 'West Women Gate', isWomen: true, isAccessible: true },
  { number: '331', direction: 'west', x: -169.2, z: -78, rotY: Math.PI / 2, width: 8.2, labelAr: 'الساحة الشمالية الغربية', labelEn: 'NW Plaza' },
  { number: '333', direction: 'west', x: -169.2, z: -112, rotY: Math.PI / 2, width: 8.2, labelAr: 'مدخل غربي شمالي', labelEn: 'Northwest Entry' },

  // North Perimeter Fence (z = -147.2, West -> East: 335 .. 351)
  { number: '335', direction: 'north', x: -140, z: -147.2, rotY: 0, width: 8.2, labelAr: 'الساحة الشمالية', labelEn: 'North Plaza' },
  { number: '337', direction: 'north', x: -104, z: -147.2, rotY: 0, width: 8.2, labelAr: 'الساحة الشمالية', labelEn: 'North Plaza' },
  { number: '339', direction: 'north', x: -68, z: -147.2, rotY: 0, width: 8.8, labelAr: 'الساحة الشمالية', labelEn: 'North Plaza', isAccessible: true },
  { number: '341', direction: 'north', x: -34, z: -147.2, rotY: 0, width: 8.2, labelAr: 'الساحة الشمالية', labelEn: 'North Plaza' },
  { number: '343', direction: 'north', x: 0, z: -147.2, rotY: 0, width: 13.6, labelAr: 'الساحة الشمالية', labelEn: 'North Plaza', isAccessible: true },
  { number: '345', direction: 'north', x: 34, z: -147.2, rotY: 0, width: 8.2, labelAr: 'الساحة الشمالية', labelEn: 'North Plaza' },
  { number: '347', direction: 'north', x: 68, z: -147.2, rotY: 0, width: 8.8, labelAr: 'الساحة الشمالية', labelEn: 'North Plaza', isAccessible: true },
  { number: '349', direction: 'north', x: 104, z: -147.2, rotY: 0, width: 8.2, labelAr: 'الساحة الشمالية', labelEn: 'North Plaza' },
  { number: '351', direction: 'north', x: 140, z: -147.2, rotY: 0, width: 8.2, labelAr: 'الساحة الشمالية', labelEn: 'North Plaza' },

  // East Perimeter Fence (x = 169.2, North -> South: 353 .. 369)
  { number: '353', direction: 'east', x: 169.2, z: -112, rotY: -Math.PI / 2, width: 8.2, labelAr: 'مدخل شرقي شمالي', labelEn: 'Northeast Entry' },
  { number: '355', direction: 'east', x: 169.2, z: -78, rotY: -Math.PI / 2, width: 8.2, labelAr: 'الساحة الشرقية الشمالية', labelEn: 'NE Plaza' },
  { number: '357', direction: 'east', x: 169.2, z: -48, rotY: -Math.PI / 2, width: 8.6, labelAr: 'محور علي بن أبي طالب', labelEn: 'Bab Ali Axis' },
  { number: '359', direction: 'east', x: 169.2, z: -18, rotY: -Math.PI / 2, width: 8.6, labelAr: 'مدخل النساء الشرقي', labelEn: 'East Women Gate', isWomen: true, isAccessible: true },
  { number: '361', direction: 'east', x: 169.2, z: -2, rotY: -Math.PI / 2, width: 10.6, labelAr: 'محور باب النساء', labelEn: "Bab al-Nisa' Axis", isWomen: true, isAccessible: true },
  { number: '363', direction: 'east', x: 169.2, z: 31, rotY: -Math.PI / 2, width: 10.6, labelAr: 'محور باب جبريل', labelEn: 'Bab Jibril Axis' },
  { number: '365', direction: 'east', x: 169.2, z: 52, rotY: -Math.PI / 2, width: 11.6, labelAr: 'محور باب البقيع', labelEn: "Bab al-Baqi' Axis", isAccessible: true },
  { number: '367', direction: 'east', x: 169.2, z: 78, rotY: -Math.PI / 2, width: 8.2, labelAr: 'الساحة الشرقية', labelEn: 'East Plaza' },
  { number: '369', direction: 'east', x: 169.2, z: 108, rotY: -Math.PI / 2, width: 9.0, labelAr: 'خدمات الساحة الشرقية', labelEn: 'East Plaza Services', isAccessible: true },
];

/** All 10 Minarets positioned strictly on exterior walls and corners of the mosque */
export const NABAWI_MINARETS: NabawiMinaretSpec[] = [
  // 4 Historic / First-Expansion Mamluk Stone Minarets on building corners (never in roof center, no green tower beside Green Dome)
  {
    id: 'minaret-sw-salam',
    nameAr: 'مئذنة باب السلام',
    nameEn: 'Bab al-Salam Minaret',
    x: -44.5,
    z: 60.0,
    height: 58,
    tier: 'historic',
  },
  {
    id: 'minaret-se-baqi',
    nameAr: 'المئذنة الجنوبية الشرقية (باب البقيع)',
    nameEn: "Southeastern Bab al-Baqi' Minaret",
    x: 64.5,
    z: 60.2,
    height: 58,
    tier: 'historic',
  },
  {
    id: 'minaret-ne-historic',
    nameAr: 'المئذنة الشرقية التاريخية',
    nameEn: 'Historic East Wing Minaret',
    x: 84.5,
    z: -44.5,
    height: 58,
    tier: 'historic',
  },
  {
    id: 'minaret-nw-historic',
    nameAr: 'المئذنة الغربية التاريخية',
    nameEn: 'Historic West Wing Minaret',
    x: -84.5,
    z: -44.5,
    height: 58,
    tier: 'historic',
  },
  // 6 Towering 104m Expansion Minarets anchored on the stepped Royal & Corner shoulders
  {
    id: 'minaret-fahd-west',
    nameAr: 'مئذنة باب الملك فهد (الغربية)',
    nameEn: 'King Fahd Gate West Minaret',
    x: -25.5,
    z: -63.8,
    height: 76,
    tier: 'expansion',
  },
  {
    id: 'minaret-fahd-east',
    nameAr: 'مئذنة باب الملك فهد (الشرقية)',
    nameEn: 'King Fahd Gate East Minaret',
    x: 25.5,
    z: -63.8,
    height: 76,
    tier: 'expansion',
  },
  {
    id: 'minaret-nw-corner',
    nameAr: 'المئذنة الشمالية الغربية الكبرى',
    nameEn: 'NW Corner Expansion Minaret',
    x: -74.5,
    z: -54.5,
    height: 76,
    tier: 'expansion',
  },
  {
    id: 'minaret-ne-corner',
    nameAr: 'المئذنة الشمالية الشرقية الكبرى',
    nameEn: 'NE Corner Expansion Minaret',
    x: 74.5,
    z: -54.5,
    height: 76,
    tier: 'expansion',
  },
  {
    id: 'minaret-sw-corner',
    nameAr: 'المئذنة الجنوبية الغربية الكبرى',
    nameEn: 'SW Corner Expansion Minaret',
    x: -84.5,
    z: 24.5,
    height: 74,
    tier: 'expansion',
  },
  {
    id: 'minaret-se-corner',
    nameAr: 'المئذنة الجنوبية الشرقية الكبرى',
    nameEn: 'SE Corner Expansion Minaret',
    x: 84.5,
    z: 24.5,
    height: 74,
    tier: 'expansion',
  },
];

/** Historical Pillars inside Al-Rawdah al-Sharifah */
export const RAWDAH_PILLARS: RawdahPillarSpec[] = [
  {
    id: 'pillar-aishah',
    nameAr: 'أسطوانة عائشة (المهاجرين)',
    nameEn: 'Ustuwanat Aishah (Pillar of Muhajirin)',
    x: 19,
    z: 46,
    noteAr: 'كان النبي ﷺ يصلي عندها مدة قبل تحول مصلاه، وتجتمع عندها قريش والمهاجرون.',
    noteEn: 'The Prophet ﷺ prayed here initially, and the Muhajirun gathered around it.',
  },
  {
    id: 'pillar-tawbah',
    nameAr: 'أسطوانة التوبة (أبي لبابة)',
    nameEn: 'Ustuwanat al-Tawbah (Abu Lubabah)',
    x: 24.8,
    z: 46,
    noteAr: 'ربط الصحابي أبو لبابة رضي الله عنه نفسه عندها ست ليالٍ حتى نزلت توبته من الله.',
    noteEn: 'Where Abu Lubabah (RA) tied himself for six nights until Allah revealed his repentance.',
  },
  {
    id: 'pillar-sarir',
    nameAr: 'أسطوانة السرير',
    nameEn: 'Ustuwanat al-Sarir (Pillar of the Bed)',
    x: 24.8,
    z: 40,
    noteAr: 'تقع شرقي أسطوانة التوبة وملاصقة لشباك الحجرة النبوية حيث كان يعتكف النبي ﷺ.',
    noteEn: 'Adjacent to the Sacred Chamber lattice where the Prophet ﷺ used to stay in I‘tikaf.',
  },
  {
    id: 'pillar-wufud',
    nameAr: 'أسطوانة الوفود',
    nameEn: 'Ustuwanat al-Wufud (Pillar of Delegations)',
    x: 24.8,
    z: 36.2,
    noteAr: 'كان يجلس عندها النبي ﷺ لاستقبال وفود العرب القادمة لإعلان إسلامها.',
    noteEn: 'Where the Prophet ﷺ sat to receive visiting Arab delegations entering Islam.',
  },
  {
    id: 'pillar-mukhallaqah',
    nameAr: 'الأسطوانة المخلقة',
    nameEn: 'Al-Ustuwanat al-Mukhallaqah',
    x: 20.0,
    z: 52.0,
    noteAr: 'تقع في قبلة الروضة الشريفة بجوار المحراب النبوي على موضع حنين الجذع للنبي ﷺ.',
    noteEn: 'Stands near the Prophetic Mihrab marking where the palm trunk wept for the Prophet ﷺ.',
  },
  {
    id: 'pillar-mahras',
    nameAr: 'أسطوانة المحرس',
    nameEn: 'Ustuwanat al-Mahras (Pillar of the Guard)',
    x: 24.8,
    z: 50.6,
    noteAr: 'سميت بمحرس علي بن أبي طالب رضي الله عنه لأنه كان يجلس عندها لحراسة النبي ﷺ.',
    noteEn: 'Named after Ali ibn Abi Talib (RA), who used to stand guard beside it for the Prophet ﷺ.',
  },
];

/**
 * Generates exact 250 exterior giant shading umbrella coordinates
 * surrounding the mosque courtyard plazas, preserving clear axial corridors
 * facing the 5 major gates.
 */
export function build250UmbrellaCoordinates(): Array<[number, number]> {
  const coords: Array<[number, number]> = [];
  const spacing = 14.0;

  // Canopy cardinal reach is 7.12m when open; 19.5m pad guarantees >= 12.38m safety gap from walls/minarets/gates
  const isInsideMosquePad = (x: number, z: number) => isInsideNabawiFootprint(x, z, 19.5);

  const isGateCorridorClear = (x: number, z: number) => {
    // North King Fahd Gate main approach axis
    if (z < -66 && Math.abs(x) < 12.5) return true;
    // South Main Plaza Entrance #309 outer axial clearing
    if (z > 120 && Math.abs(x) < 1.0) return true;
    // West Bab al-Salam recessed approach corridor
    if (x < -66 && Math.abs(z - 47) < 9.0) return true;
    // West Bab al-Rahmah axial plaza approach
    if (x < -86 && x > -140 && Math.abs(z - 13.5) < 8.0) return true;
    // East Bab al-Baqi' / Bab Jibril / Bab al-Nisa' main walkways
    if (x > 66 && (Math.abs(z - 51.4) < 8.5 || Math.abs(z - 32.0) < 8.0)) return true;
    if (x > 86 && x < 140 && Math.abs(z - 13.5) < 8.0) return true;
    return false;
  };

  // Ring bands around West, North, East, and South courtyards
  for (let gx = -12; gx <= 12; gx++) {
    for (let gz = -10; gz <= 9; gz++) {
      const x = gx * spacing;
      const z = gz * spacing;
      if (isInsideMosquePad(x, z)) continue;
      if (isGateCorridorClear(x, z)) continue;
      if (Math.abs(x) > 161.5 || z < -139.5 || z > 127.5) continue;
      coords.push([x, z]);
    }
  }

  // If count differs from 250, fill or trim symmetrically around South & North plaza aprons
  const extraRingCandidates: Array<[number, number]> = [];
  for (let gx = -12; gx <= 12; gx++) {
    for (const z of [-138, 126, -126, 112]) {
      const x = gx * spacing;
      if (Math.abs(x) <= 161.5 && !isInsideMosquePad(x, z) && !isGateCorridorClear(x, z)) {
        extraRingCandidates.push([x, z]);
      }
    }
  }

  const keySet = new Set(coords.map(([cx, cz]) => `${cx.toFixed(1)},${cz.toFixed(1)}`));
  for (const pt of extraRingCandidates) {
    if (coords.length >= 250) break;
    const key = `${pt[0].toFixed(1)},${pt[1].toFixed(1)}`;
    if (!keySet.has(key)) {
      keySet.add(key);
      coords.push(pt);
    }
  }

  if (coords.length > 250) {
    // Trim farthest corners cleanly to maintain exact 250 count
    coords.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
    return coords.slice(0, 250);
  }
  return coords;
}

export const NABAWI_UMBRELLA_COORDS: Array<[number, number]> = build250UmbrellaCoordinates();

/**
 * 27 Retractable / Sliding Domes over 3 rectangular internal courtyards (9 per courtyard = 27)
 */
export const NABAWI_27_DOMES_COORDS: Array<{ x: number; z: number; courtyardIdx: number }> = (() => {
  const domes: Array<{ x: number; z: number; courtyardIdx: number }> = [];
  // West Courtyard (3 x 3 = 9), Central-North Courtyard (3 x 3 = 9), East Courtyard (3 x 3 = 9)
  const courtyards = [
    { cx: -50, cz: -10, idx: 0 },
    { cx: 0, cz: -20, idx: 1 },
    { cx: 50, cz: -10, idx: 2 },
  ];
  for (const cy of courtyards) {
    for (let ix = -1; ix <= 1; ix++) {
      for (let iz = -1; iz <= 1; iz++) {
        domes.push({
          x: cy.cx + ix * 10,
          z: cy.cz + iz * 10,
          courtyardIdx: cy.idx,
        });
      }
    }
  }
  return domes;
})();

/**
 * Landmarks list ordered as specified for the interactive "المعالم" card & smooth camera glides
 */
export const NABAWI_LANDMARKS: NabawiLandmarkInfo[] = [
  {
    id: 'exterior-overview',
    nameAr: 'المسجد النبوي الشريف',
    nameEn: 'Al-Masjid an-Nabawi Overview',
    subtitleAr: 'نظرة شاملة على الحرم النبوي والساحات والمظلات والمآذن',
    subtitleEn: 'Full aerial view of the Prophet’s Mosque, courtyards & minarets',
    position: [0, 8, 0],
    cameraOffset: [165, 112, 165],
    targetOffset: [4, 6, 4],
    descriptionAr:
      'ثاني الحرمين الشريفين ومسجد رسول الله ﷺ بالمدينة المنورة، يجمع بين القبة الخضراء والحجرة النبوية والروضة الشريفة والتوسعة السعودية الكبرى المحاطة بـ 250 مظلة عملاقة وعشر مآذن.',
    descriptionEn:
      'The Second Holiest Mosque in Islam in Al-Madinah Al-Munawwarah, encompassing the Green Dome, Sacred Chamber, Al-Rawdah al-Sharifah, 250 retractable shading umbrellas, and ten soaring minarets.',
    ritualNoteAr: '«صَلَاةٌ فِي مَسْجِدِي هَذَا خَيْرٌ مِنْ أَلْفِ صَلَاةٍ فِيمَا سِوَاهُ إِلَّا الْمَسْجِدَ الْحَرَامَ» [متفق عليه]',
    ritualNoteEn: '“One prayer in this mosque of mine is better than a thousand prayers elsewhere, except Al-Masjid al-Haram.” [Agreed upon]',
    walkEntry: { pos: [-74, 2.55, 46], yaw: -Math.PI / 2 },
  },
  {
    id: 'green-dome',
    nameAr: 'القبة الخضراء',
    nameEn: 'The Green Dome',
    subtitleAr: 'فوق الحجرة النبوية في الجهة الجنوبية الشرقية',
    subtitleEn: 'Crowning the Sacred Chamber in the Southeast corner',
    position: [36, 26, 44],
    cameraOffset: [76, 42, 86],
    targetOffset: [36, 20, 44],
    descriptionAr:
      'تعلو القبة الخضراء المباركة الحجرة النبوية الشريفة التي تضم قبر النبي محمد ﷺ وصاحبيه أبي بكر الصديق وعمر بن الخطاب رضي الله عنهما، ويعتليها الهلال الذهبي المتوهج ليلاً.',
    descriptionEn:
      'Standing over the Sacred Chamber holding the graves of Prophet Muhammad ﷺ and his companions Abu Bakr and Umar (RA), crowned with a golden crescent glowing gently at night.',
    infoSectionsAr: [
      { label: 'الموقع:', text: 'الزاوية الجنوبية الشرقية من المسجد النبوي فوق الحجرة الشريفة.' },
      { label: 'الأثر التاريخي:', text: 'بُنيت عام 678 هـ وطُليت باللون الأخضر المميز في العهد العثماني لتصبح رمزاً للمدينة المنورة.' },
    ],
    infoSectionsEn: [
      { label: 'Location:', text: 'Southeastern corner directly above the Sacred Chamber.' },
      { label: 'History:', text: 'First erected in 678 AH and famously painted its signature emerald green.' },
    ],
    walkEntry: { pos: [72, 2.55, 76], yaw: 0.72 },
  },
  {
    id: 'giant-umbrellas',
    nameAr: 'المظلات العملاقة',
    nameEn: 'Giant Shading Umbrellas (250)',
    subtitleAr: '٢٥٠ مظلة بيضاء متحركة تفتح نهاراً وتُغلق عند الغروب',
    subtitleEn: '250 retractable white shade umbrellas with mist cooling & night lights',
    position: [0, 12, -96],
    cameraOffset: [68, 40, -138],
    targetOffset: [0, 8, -88],
    descriptionAr:
      'مئتان وخمسون مظلة بيضاء عملاقة موزعة في الساحات المحيطة بالمسجد النبوي، مزودة بمراوح رذاذ لتلطيف الجو وإضاءة سفلية، وتنفتح ميكانيكياً كالزهور نهاراً ثم تُغلق تدريجياً عند الغروب.',
    descriptionEn:
      'Two hundred fifty monumental white shading canopies across the surrounding plazas, equipped with mist fans and under-canopy lights that mechanically blossom open by day and fold closed at dusk.',
    infoSectionsAr: [
      { label: 'العدد الإجمالي:', text: '250 مظلة تغطي نحو 143 ألف متر مربع من الساحات الخارجية.' },
      { label: 'التقنية:', text: 'وحدات تكييف بالضباب المدمجة في الأعمدة وتصميم مقاوم للرياح والحرارة.' },
    ],
    infoSectionsEn: [
      { label: 'Total Count:', text: '250 canopies shading ~143,000 m² of marble courtyards.' },
      { label: 'Engineering:', text: 'Integrated misting cooling units and warm uplights inside each column.' },
    ],
    walkEntry: { pos: [-14, 2.55, -104], yaw: 0.2 },
  },
  {
    id: 'hujrah-muwajahah',
    nameAr: 'الحجرة النبوية والمواجهة الشريفة',
    nameEn: 'Sacred Chamber & Al-Muwajahah',
    subtitleAr: 'المقصورة النحاسية الخضراء والثلاث فتحات المذهبة',
    subtitleEn: 'Gilded green brass enclosure & the three circular greeting apertures',
    position: [36, 4.2, 52.2],
    cameraOffset: [36, 3.8, 57.6],
    targetOffset: [36, 3.3, 52.1],
    descriptionAr:
      'مقصورة الحجرة النبوية الشريفة بشبكها النحاسي الأخضر المذهب ونقوشها الذهبية، وتضم في واجهتها القبلية «المواجهة الشريفة» بثلاث فتحات دائرية مذهبة: مواجهة قبر النبي ﷺ أولاً، ثم أبي بكر الصديق، ثم عمر بن الخطاب رضي الله عنهما.',
    descriptionEn:
      'The green and gilded brass enclosure surrounding the Prophet’s ﷺ resting chamber. Its south facade houses Al-Muwajahah al-Sharifah with three golden circular openings facing Prophet Muhammad ﷺ, Abu Bakr (RA), and Umar (RA).',
    infoSectionsAr: [
      { label: 'الفتحة الأولى (يمين المتجه للشرق):', text: 'مواجهة قبر سيدنا محمد رسول الله ﷺ.' },
      { label: 'الفتحة الثانية:', text: 'مواجهة قبر سيدنا أبي بكر الصديق رضي الله عنه.' },
      { label: 'الفتحة الثالثة:', text: 'مواجهة قبر سيدنا عمر بن الخطاب رضي الله عنه.' },
    ],
    infoSectionsEn: [
      { label: '1st Aperture:', text: 'Facing the resting place of Prophet Muhammad ﷺ.' },
      { label: '2nd Aperture:', text: 'Facing Abu Bakr al-Siddiq (RA).' },
      { label: '3rd Aperture:', text: 'Facing Umar ibn al-Khattab (RA).' },
    ],
    ritualNoteAr: 'يُسلم الزائر بأدب وخفض صوت: «السلام عليك يا رسول الله»، ثم يتأخر قليلاً ليسلم على أبي بكر ثم عمر رضي الله عنهما.',
    ritualNoteEn: 'Offer greetings softly with reverence: “Peace be upon you, O Messenger of Allah”, then step slightly east for Abu Bakr and Umar (RA).',
    walkEntry: { pos: [36, 2.55, 57.6], yaw: 0 },
  },
  {
    id: 'rawdah-sharifah',
    nameAr: 'الروضة الشريفة',
    nameEn: 'Al-Rawdah al-Sharifah',
    subtitleAr: 'بين المنبر الشريف والحجرة النبوية — السجاد الأخضر المميز',
    subtitleEn: 'Between the Minbar & Sacred Chamber — Distinguished by green carpets',
    position: [19.5, 1.5, 47.0],
    cameraOffset: [17.0, 4.8, 30.8],
    targetOffset: [19.5, 1.8, 52.5],
    descriptionAr:
      'البقعة المباركة الواقعة بين بيت النبي ﷺ ومنبره الشريف، وتتميز بسجادها الأخضر الفاخر وأعمدتها التاريخية المشهورة: أسطوانة عائشة، وأسطوانة التوبة، وأسطوانة السرير، وأسطوانة الوفود، إضافة إلى المكبرية (دكة الأغوات).',
    descriptionEn:
      'The blessed garden between the Prophet’s ﷺ home and pulpit, immediately recognizable by its emerald-green carpets, marble Dikkat al-Aghawat, and famous historic pillars (Aishah, al-Tawbah, al-Sarir, al-Wufud).',
    ritualNoteAr: 'قال رسول الله ﷺ: «مَا بَيْنَ بَيْتِي وَمِنْبَرِي رَوْضَةٌ مِنْ رِيَاضِ الْجَنَّةِ» [متفق عليه]',
    ritualNoteEn: '“What is between my house and my pulpit is a garden from the gardens of Paradise.” [Agreed upon]',
    walkEntry: { pos: [17.0, 2.55, 31.5], yaw: Math.PI },
  },
  {
    id: 'minbar-sharif',
    nameAr: 'المنبر الشريف',
    nameEn: 'Al-Minbar al-Sharif',
    subtitleAr: 'المنبر الرخامي الأبيض ملاصقاً لجدار القبلة عن يمين المحراب النبوي',
    subtitleEn: 'White marble ornate pulpit flush against Qiblah wall immediately right of Mihrab',
    position: [16.0, 5.15, 57.15],
    cameraOffset: [16.0, 3.8, 50.2],
    targetOffset: [16.0, 3.2, 58.5],
    descriptionAr:
      'المنبر العثماني الرخامي الأبيض المزخرف بالباب الخشبي المنقوش والمذهب والدرجات الرخامية المنقوشة والقبة الصغيرة أعلى الجلسة، ملاصقاً لجدار القبلة الجنوبي عن يمين المحراب النبوي مباشرة.',
    descriptionEn:
      'The carved white marble pulpit with gilded portal doors, sculpted steps, and cupola canopy set flush against the southern Qiblah wall directly on the right of the Mihrab.',
    ritualNoteAr: 'يقع عن يمين المحراب النبوي الشريف ملاصقاً لجدار القبلة دون إعاقة لصفوف المصلين.',
    ritualNoteEn: 'Positioned beside Al-Mihrab al-Nabawi along the Qiblah wall leaving prayer rows unobstructed.',
    walkEntry: { pos: [16.0, 2.55, 50.8], yaw: Math.PI },
  },
  {
    id: 'mihrab-nabawi',
    nameAr: 'المحراب النبوي',
    nameEn: 'Al-Mihrab al-Nabawi',
    subtitleAr: 'محراب صلاة النبي ﷺ مدمجاً في جدار القبلة وسط الروضة الشريفة',
    subtitleEn: 'Prophetic prayer niche set flush into the southern Qiblah wall of Al-Rawdah',
    position: [19.6, 2.8, 59.5],
    cameraOffset: [18.5, 3.8, 49.0],
    targetOffset: [19.6, 2.8, 59.8],
    descriptionAr:
      'المحراب النبوي الشريف المكسو بالرخام المطعم والفسيفساء المذهبة في منتصف جدار القبلة الجنوبي بين المنبر يميناً والحجرة النبوية يساراً، حيث صلى النبي ﷺ بالناس بعد تحويل القبلة نحو الكعبة.',
    descriptionEn:
      'The marble and gilded mosaic prayer niche set directly in the solid Qiblah wall between the Minbar on the right and Sacred Chamber on the left, marking where the Prophet ﷺ led prayers toward Makkah.',
    ritualNoteAr: 'تقع جواره تماماً المساحة المباركة التي أمَّ فيها النبي ﷺ أصحابه طيلة حياته بالمدينة.',
    ritualNoteEn: 'Stands right where Prophet Muhammad ﷺ stood leading congregational prayers in Madinah.',
    walkEntry: { pos: [18.5, 2.55, 49.0], yaw: Math.PI },
  },
  {
    id: 'bab-al-salam-gate',
    nameAr: 'باب السلام',
    nameEn: 'Bab al-Salam',
    subtitleAr: 'البوابة التاريخية للدخول نحو الروضة والمواجهة',
    subtitleEn: 'Historic western gate leading to Al-Rawdah & Al-Muwajahah',
    position: [-66.5, 6.2, 46],
    cameraOffset: [-106, 31, 50],
    targetOffset: [-66, 8.2, 46],
    descriptionAr:
      'بوابة السلام الشامخة على الواجهة الغربية الجنوبية بزخارفها الرخامية وأقواسها المتداخلة ونقش «محمد رسول الله» المذهب، ومنه ينطلق الزائر في صف منظم نحو الروضة الشريفة والسلام على النبي ﷺ.',
    descriptionEn:
      'Monumental historic portal on the recessed southwest facade crowned with striped stonework arches and “Muhammad Rasool Allah” calligraphy, serving as the traditional entry path toward Al-Rawdah and the Greeting Corridor.',
    walkEntry: { pos: [-78, 2.55, 46], yaw: -Math.PI / 2 },
  },
  {
    id: 'ten-minarets',
    nameAr: 'المآذن العشر',
    nameEn: 'The Ten Minarets',
    subtitleAr: '٤ مآذن تاريخية و٦ مآذن توسعة بطرازها المديني المميز',
    subtitleEn: '4 historic & 6 tall expansion minarets with glowing golden crescents',
    position: [21, 48, -65],
    cameraOffset: [82, 58, -142],
    targetOffset: [0, 32, -60],
    descriptionAr:
      'عشر مآذن مهيبة تحيط بالمسجد النبوي، تتدرج من قواعد مربعة فمثمنة فأعمدة أسطوانية مزخرفة وشرفات محمولة بالمقرنصات وتعلوها أهلة ذهبية تتوهج نوراً في السماء ليلاً.',
    descriptionEn:
      'Ten iconic Madinah minarets combining square granite bases, octagonal shafts, ribbed cylindrical upper tiers, muqarnas balconies, and golden crescents illuminated nightly.',
    infoSectionsAr: [
      { label: 'التكوين:', text: '4 مآذن رئيسية حول الحرم القديم + 6 مآذن عالية في التوسعة السعودية بارتفاع 104 أمتار.' },
    ],
    infoSectionsEn: [
      { label: 'Composition:', text: '4 historic inner minarets + 6 towering 104-meter Saudi Expansion minarets.' },
    ],
    walkEntry: { pos: [0, 2.55, -88], yaw: 0 },
  },
  {
    id: 'exterior-courtyards',
    nameAr: 'الساحات الخارجية',
    nameEn: 'Exterior Marble Courtyards',
    subtitleAr: 'أرضيات الرخام الأبيض العاكس للحرارة والفواصل الهندسية',
    subtitleEn: 'Heat-reflecting white marble plazas with geometric granite borders',
    position: [-112, 1.5, -24],
    cameraOffset: [-156, 38, 12],
    targetOffset: [-98, 2, -24],
    descriptionAr:
      'ساحات شاسعة مفروشة برخام «ثاسوس» الأبيض العاكس للحرارة حتى تحت شمس الظهيرة، مقسمة بفواصل هندسية جرانيتية داكنة تحدد صفوف الصلاة في الساحات وتحت المظلات.',
    descriptionEn:
      'Vast exterior courtyards paved in heat-reflecting white marble with dark granite geometric inlays organizing prayer rows across all outdoor shaded plazas.',
    walkEntry: { pos: [-112, 2.55, -18], yaw: -Math.PI / 2 },
  },
  {
    id: 'sliding-domes-27',
    nameAr: 'القباب الـ ٢٧ المتحركة',
    nameEn: '27 Sliding Domes',
    subtitleAr: 'قباب الأفنية الداخلية المزخرفة بالنقوش المذهبة',
    subtitleEn: '27 mechanized courtyard domes with gilded inner medallions',
    position: [0, 14, -20],
    cameraOffset: [22, 26, 2],
    targetOffset: [0, 11.5, -20],
    descriptionAr:
      'سبع وعشرون قبة متحركة تتحرك على قضبان فوق الأفنية الداخلية للمسجد النبوي لتنظيم التهوية الطبيعية والإضاءة، وتتزين من الداخل بنقوش هندسية مذهبة متقنة.',
    descriptionEn:
      'Twenty-seven retractable courtyard domes mounted over the interior courtyards to allow natural daylight and ventilation while showcasing gilded geometric artistry.',
    walkEntry: { pos: [0, 2.55, -20], yaw: 0 },
  },
  {
    id: 'perimeter-fence-gates',
    nameAr: 'السور والبوابات المرقمة',
    nameEn: 'Perimeter Fence & Numbered Gates',
    subtitleAr: 'سياج الساحات المرقم (٣٠١ - ٣٦٩) ومداخل المسجد ومسارات النساء وذوي الاحتياجات',
    subtitleEn: 'Numbered plaza perimeter gates (301–369), building portals & accessible lanes',
    position: [0, 3.8, -147.2],
    cameraOffset: [42, 28, -198],
    targetOffset: [0, 3.5, -130],
    descriptionAr:
      'يحيط بالمسجد النبوي وساحاته سياج وحدود خارجية مزودة بعشرات البوابات والمداخل المرقمة لتنظيم حركة الدخول والخروج، إلى جانب أبواب مبنى المسجد نفسه (نحو 70 إلى 100 باب ومدخل في المجمع)، مع مسارات مخصصة للنساء ومنحدرات وخدمات لذوي الاحتياجات الخاصة.',
    descriptionEn:
      'An ornate marble-and-bronze perimeter boundary surrounds the plazas with dozens of numbered entrance gates (301–369) alongside direct numbered mosque portals, organizing crowd flow with dedicated women sections and wheelchair accessibility ramps.',
    infoSectionsAr: [
      { label: 'أبواب الساحات:', text: 'بوابات مرقمة متسلسلة (301–369) حول الجهات الأربع بمسارات تفويج منظمة.' },
      { label: 'النساء وذوو الاحتياجات:', text: 'مداخل مخصصة لمصليات النساء ومنحدرات ومراكز خدمة عند الأبواب الرئيسية والجنوبية (مثل 301 و329 و359 و361).' },
    ],
    infoSectionsEn: [
      { label: 'Plaza Entrances:', text: 'Sequentially numbered perimeter gates (301–369) organizing crowd movement across all 4 sides.' },
      { label: 'Women & Accessibility:', text: 'Dedicated women entrances and sloped accessibility ramps with crowd bollards at key gates.' },
    ],
    walkEntry: { pos: [0, 2.55, -154], yaw: 0 },
  },
  {
    id: 'baqi-al-gharqad',
    nameAr: 'بقيع الغرقد',
    nameEn: "Baqi' al-Gharqad Cemetery",
    subtitleAr: 'المقبرة التاريخية لأهل المدينة والصحابة مقابل باب البقيع والقبة الخضراء',
    subtitleEn: 'Historic Madinah cemetery opposite Bab al-Baqi (#41) & Green Dome',
    position: [232, 6, 52],
    cameraOffset: [158, 28, 96],
    targetOffset: [232, 2.5, 52],
    descriptionAr:
      'مقبرة بقيع الغرقد المباركة الواقعة في الجهة الجنوبية الشرقية مقابل باب البقيع (باب 41) والقبة الخضراء، وتضم آلافاً من الصحابة وأمهات المؤمنين وآل البيت. يتميز بتخطيطه الهادئ وممراته الحجرية المنظمة وقبوره المسنّمة البسيطة بارتفاع لا يتجاوز شبراً.',
    descriptionEn:
      "The blessed cemetery of Baqi' al-Gharqad directly southeast of Al-Masjid an-Nabawi facing Bab al-Baqi' (#41), organized with calm light-stone pedestrian walkways and simple low earthen graves following Prophetic tradition.",
    infoSectionsAr: [
      { label: 'الموقع:', text: 'خلف الساحة الشرقية مباشرةً على محور باب البقيع، يفصله عنها ممر خارجي مرصوف.' },
      { label: 'السمة المعمارية:', text: 'سور حجري بيج فاتح بفتحات مقوسة ذات شبك أخضر، وبوابة رئيسية تعلوها مظلة بيضاء ولوحة «بقيع الغرقد».' },
    ],
    infoSectionsEn: [
      { label: 'Location:', text: "Behind the Eastern Piazza along the Bab al-Baqi' axis, separated by a paved boulevard." },
      { label: 'Architecture:', text: 'Light beige stone perimeter wall with arched green-metal grilles, white entrance canopy, and low gravel mounds.' },
    ],
    ritualNoteAr: 'يُسلم الزائر على أهل البقيع: «السَّلَامُ عَلَيْكُمْ دَارَ قَوْمٍ مُؤْمِنِينَ، وَإِنَّا إِنْ شَاءَ اللَّهُ بِكُمْ لَاحِقُونَ».',
    ritualNoteEn: 'Offer salutations to the residents of Al-Baqi‘: “Peace be upon you, abode of believing folk, and we shall soon join you, Allah willing.”',
    walkEntry: { pos: [179.5, 2.55, 52], yaw: -Math.PI / 2 },
  },
];

export const NABAWI_INTERIOR_LANDMARK_IDS = new Set<string>([
  'hujrah-muwajahah',
  'rawdah-sharifah',
  'minbar-sharif',
  'mihrab-nabawi',
]);
