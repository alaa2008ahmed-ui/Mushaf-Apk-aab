import type { ShareDesignId, ShareDesignMeta, DesignTypographyTheme } from './shareCardDesigns';

export type PhotoPackId = 'photo_01' | 'photo_02' | 'photo_03' | 'photo_04' | 'photo_05';

export interface PhotoPackInfo {
  id: PhotoPackId;
  folder: '01' | '02' | '03' | '04' | '05';
  nameAr: string;
  nameEn: string;
}

export const PHOTO_PACKS: PhotoPackInfo[] = [
  { id: 'photo_01', folder: '01', nameAr: 'مناظر طبيعية', nameEn: 'Nature Gallery' },
  { id: 'photo_02', folder: '02', nameAr: 'إطارات كلاسيكية', nameEn: 'Classic Frames' },
  { id: 'photo_03', folder: '03', nameAr: 'محاريب إسلامية', nameEn: 'Islamic Arches' },
  { id: 'photo_04', folder: '04', nameAr: 'لوحات مزخرفة', nameEn: 'Ornate Borders' },
  { id: 'photo_05', folder: '05', nameAr: 'تحت الماء', nameEn: 'Underwater' },
];

export interface PhotoFrameInsets {
  topPct: number;
  bottomPct: number;
  sidePct: number;
}

export interface PhotoScrimConfig {
  mode: 'dark' | 'light';
  topAlpha: number;
  midAlpha: number;
  bottomAlpha: number;
}

export type PhotoShareDesignId =
  // Folder 01 (40 Nature Photography)
  | 'photo_01_1'
  | 'photo_01_2'
  | 'photo_01_3'
  | 'photo_01_4'
  | 'photo_01_5'
  | 'photo_01_6'
  | 'photo_01_8'
  | 'photo_01_10'
  | 'photo_01_11'
  | 'photo_01_12'
  | 'photo_01_14'
  | 'photo_01_16'
  | 'photo_01_17'
  | 'photo_01_19'
  | 'photo_01_20'
  | 'photo_01_21'
  | 'photo_01_24'
  | 'photo_01_26'
  | 'photo_01_27'
  | 'photo_01_28'
  | 'photo_01_29'
  | 'photo_01_30'
  | 'photo_01_31'
  | 'photo_01_32'
  | 'photo_01_33'
  | 'photo_01_34'
  | 'photo_01_35'
  | 'photo_01_36'
  | 'photo_01_37'
  | 'photo_01_38'
  | 'photo_01_39'
  | 'photo_01_40'
  | 'photo_01_41'
  | 'photo_01_42'
  | 'photo_01_44'
  | 'photo_01_45'
  | 'photo_01_46'
  | 'photo_01_47'
  | 'photo_01_48'
  | 'photo_01_49'
  // Folder 02 (20 Classic Framed Cards)
  | 'photo_02_1'
  | 'photo_02_2'
  | 'photo_02_3'
  | 'photo_02_83'
  | 'photo_02_84'
  | 'photo_02_85'
  | 'photo_02_86'
  | 'photo_02_87'
  | 'photo_02_88'
  | 'photo_02_89'
  | 'photo_02_90'
  | 'photo_02_91'
  | 'photo_02_92'
  | 'photo_02_93'
  | 'photo_02_94'
  | 'photo_02_95'
  | 'photo_02_96'
  | 'photo_02_97'
  | 'photo_02_98'
  | 'photo_02_100'
  // Folder 03 (20 Islamic Arch Cards)
  | 'photo_03_01'
  | 'photo_03_02'
  | 'photo_03_03'
  | 'photo_03_04'
  | 'photo_03_05'
  | 'photo_03_06'
  | 'photo_03_07'
  | 'photo_03_08'
  | 'photo_03_09'
  | 'photo_03_10'
  | 'photo_03_2'
  | 'photo_03_59'
  | 'photo_03_67'
  | 'photo_03_68'
  | 'photo_03_69'
  | 'photo_03_70'
  | 'photo_03_71'
  | 'photo_03_72'
  | 'photo_03_73'
  | 'photo_03_75'
  // Folder 04 (20 Ornate Illuminated Frame Cards)
  | 'photo_04_5'
  | 'photo_04_6'
  | 'photo_04_7'
  | 'photo_04_8'
  | 'photo_04_9'
  | 'photo_04_10'
  | 'photo_04_11'
  | 'photo_04_12'
  | 'photo_04_13'
  | 'photo_04_14'
  | 'photo_04_15'
  | 'photo_04_16'
  | 'photo_04_17'
  | 'photo_04_18'
  | 'photo_04_19'
  | 'photo_04_20'
  | 'photo_04_61'
  | 'photo_04_76'
  | 'photo_04_77'
  | 'photo_04_99'
  // Folder 05 (20 Underwater Photography)
  | 'photo_05_1'
  | 'photo_05_2'
  | 'photo_05_3'
  | 'photo_05_4'
  | 'photo_05_5'
  | 'photo_05_6'
  | 'photo_05_7'
  | 'photo_05_8'
  | 'photo_05_9'
  | 'photo_05_10'
  | 'photo_05_11'
  | 'photo_05_12'
  | 'photo_05_13'
  | 'photo_05_14'
  | 'photo_05_15'
  | 'photo_05_16'
  | 'photo_05_17'
  | 'photo_05_18'
  | 'photo_05_19'
  | 'photo_05_21';

interface PhotoSpec {
  id: PhotoShareDesignId;
  pack: PhotoPackId;
  url: string;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  bgHex: string;
  accentHex: string;
  inkPrimary: string;
  inkAccent: string;
  inkMuted: string;
  isDark: boolean;
  insets: PhotoFrameInsets;
  scrim?: PhotoScrimConfig;
}

const DEFAULT_INSETS_01: PhotoFrameInsets = { topPct: 0.068, bottomPct: 0.056, sidePct: 0.075 };
const DEFAULT_INSETS_02: PhotoFrameInsets = { topPct: 0.096, bottomPct: 0.096, sidePct: 0.118 };
const DEFAULT_INSETS_03: PhotoFrameInsets = { topPct: 0.25, bottomPct: 0.125, sidePct: 0.175 };

function p01(
  num: string,
  nameAr: string,
  nameEn: string,
  bgHex: string,
  accentHex: string,
  isDark: boolean,
  scrim: PhotoScrimConfig
): PhotoSpec {
  return {
    id: `photo_01_${num}` as PhotoShareDesignId,
    pack: 'photo_01',
    url: `/assets/share_cards/01/${num}.webp`,
    nameAr,
    nameEn,
    descAr: `مشهد طبيعي واقعي: ${nameAr}`,
    descEn: `Natural photography backdrop: ${nameEn}`,
    bgHex,
    accentHex,
    inkPrimary: isDark ? '#FFFFFF' : '#0F172A',
    inkAccent: isDark ? accentHex : '#1E293B',
    inkMuted: isDark ? 'rgba(255,255,255,0.88)' : '#334155',
    isDark,
    insets: DEFAULT_INSETS_01,
    scrim,
  };
}

function p02(
  num: string,
  fileName: string,
  nameAr: string,
  nameEn: string,
  bgHex: string,
  accentHex: string,
  isDark: boolean,
  inkPrimary: string,
  inkAccent: string,
  inkMuted: string,
  insets: PhotoFrameInsets = DEFAULT_INSETS_02
): PhotoSpec {
  return {
    id: `photo_02_${num}` as PhotoShareDesignId,
    pack: 'photo_02',
    url: `/assets/share_cards/02/${fileName}`,
    nameAr,
    nameEn,
    descAr: `بطاقة بإطار هندسي أنيق: ${nameAr}`,
    descEn: `Minimal framed design: ${nameEn}`,
    bgHex,
    accentHex,
    inkPrimary,
    inkAccent,
    inkMuted,
    isDark,
    insets,
  };
}

function p03(
  num: string,
  fileName: string,
  nameAr: string,
  nameEn: string,
  bgHex: string,
  accentHex: string,
  isDark: boolean,
  inkPrimary: string,
  inkAccent: string,
  inkMuted: string,
  insets: PhotoFrameInsets = DEFAULT_INSETS_03,
  scrim?: PhotoScrimConfig
): PhotoSpec {
  return {
    id: `photo_03_${num}` as PhotoShareDesignId,
    pack: 'photo_03',
    url: `/assets/share_cards/03/${fileName}`,
    nameAr,
    nameEn,
    descAr: `تصميم محراب إسلامي مزخرف: ${nameAr}`,
    descEn: `Architectural Islamic arch frame: ${nameEn}`,
    bgHex,
    accentHex,
    inkPrimary,
    inkAccent,
    inkMuted,
    isDark,
    insets,
    scrim,
  };
}

function p04(
  num: string,
  fileName: string,
  nameAr: string,
  nameEn: string,
  bgHex: string,
  accentHex: string,
  isDark: boolean,
  inkPrimary: string,
  inkAccent: string,
  inkMuted: string,
  insets: PhotoFrameInsets
): PhotoSpec {
  return {
    id: `photo_04_${num}` as PhotoShareDesignId,
    pack: 'photo_04',
    url: `/assets/share_cards/04/${fileName}`,
    nameAr,
    nameEn,
    descAr: `لوحة مزخرفة بإطار فني: ${nameAr}`,
    descEn: `Ornate illuminated border card: ${nameEn}`,
    bgHex,
    accentHex,
    inkPrimary,
    inkAccent,
    inkMuted,
    isDark,
    insets,
  };
}

function p05(
  num: string,
  fileName: string,
  nameAr: string,
  nameEn: string,
  bgHex: string,
  accentHex: string,
  isDark: boolean,
  scrim: PhotoScrimConfig
): PhotoSpec {
  return {
    id: `photo_05_${num}` as PhotoShareDesignId,
    pack: 'photo_05',
    url: `/assets/share_cards/05/${fileName}`,
    nameAr,
    nameEn,
    descAr: `مشهد أعماق البحار: ${nameAr}`,
    descEn: `Underwater ocean photography: ${nameEn}`,
    bgHex,
    accentHex,
    inkPrimary: isDark ? '#FFFFFF' : '#062438',
    inkAccent: isDark ? accentHex : '#082F49',
    inkMuted: isDark ? 'rgba(255,255,255,0.88)' : '#0C4A6E',
    isDark,
    insets: DEFAULT_INSETS_01,
    scrim,
  };
}

const PHOTO_SPECS: PhotoSpec[] = [
  // ==========================================================================
  // PACK 01: مناظر طبيعية / Nature Gallery (40 real nature photographs)
  // ==========================================================================
  p01('1', 'شفق الوادي الوردي', 'Canyon Sunset Glow', '#5F3626', '#FFE4C4', true, { mode: 'dark', topAlpha: 0.34, midAlpha: 0.24, bottomAlpha: 0.34 }),
  p01('2', 'قمم الغيوم الصباحية', 'Misty Mountain Peaks', '#6D6D62', '#FDE68A', true, { mode: 'dark', topAlpha: 0.26, midAlpha: 0.28, bottomAlpha: 0.36 }),
  p01('3', 'غيوم الخوخ والجبال', 'Peach Cloud Ridges', '#67484D', '#FFEDD5', true, { mode: 'dark', topAlpha: 0.38, midAlpha: 0.24, bottomAlpha: 0.32 }),
  p01('4', 'شلال الغابات العميقة', 'Forest Waterfall Mist', '#546A73', '#E0F2FE', true, { mode: 'dark', topAlpha: 0.38, midAlpha: 0.26, bottomAlpha: 0.34 }),
  p01('5', 'مروج الغابة المشرقة', 'Sunlit Woodland Glade', '#6D6C29', '#FEF08A', true, { mode: 'dark', topAlpha: 0.34, midAlpha: 0.26, bottomAlpha: 0.32 }),
  p01('6', 'غسق الورد الهادئ', 'Pastel Rose Twilight', '#BEA5A5', '#4C0519', false, { mode: 'light', topAlpha: 0.22, midAlpha: 0.16, bottomAlpha: 0.08 }),
  p01('8', 'بحيرة الفيروز الاستوائية', 'Turquoise Reef Lagoon', '#5C9AA4', '#E0F2FE', true, { mode: 'dark', topAlpha: 0.42, midAlpha: 0.34, bottomAlpha: 0.38 }),
  p01('10', 'سكون الوادي الأخضر', 'Emerald Canyon River', '#7C624A', '#FEF3C7', true, { mode: 'dark', topAlpha: 0.38, midAlpha: 0.26, bottomAlpha: 0.34 }),
  p01('11', 'أشعة الغروب على الجبل', 'Mountain Sunbeams', '#5B6B6D', '#FDE68A', true, { mode: 'dark', topAlpha: 0.40, midAlpha: 0.26, bottomAlpha: 0.32 }),
  p01('12', 'غابة الصنوبر الضبابية', 'Misty Pine Canopy', '#53554D', '#ECFDF5', true, { mode: 'dark', topAlpha: 0.30, midAlpha: 0.26, bottomAlpha: 0.34 }),
  p01('14', 'صخور الصحراء المضاءة', 'Sunlit Desert Arches', '#93897B', '#FEF3C7', true, { mode: 'dark', topAlpha: 0.44, midAlpha: 0.34, bottomAlpha: 0.34 }),
  p01('16', 'مسار الواحة الخضراء', 'Verdant Oasis Trail', '#69724A', '#ECFDF5', true, { mode: 'dark', topAlpha: 0.34, midAlpha: 0.28, bottomAlpha: 0.36 }),
  p01('17', 'جدول الغابة الصافي', 'Quiet Woodland Brook', '#58634A', '#D1FAE5', true, { mode: 'dark', topAlpha: 0.26, midAlpha: 0.26, bottomAlpha: 0.34 }),
  p01('19', 'أفق الغيم والبحيرة', 'Lake & Silver Clouds', '#6F6C5F', '#FDE68A', true, { mode: 'dark', topAlpha: 0.36, midAlpha: 0.28, bottomAlpha: 0.32 }),
  p01('20', 'شتاء الجبال الثلجية', 'Snowy Alpine Morning', '#7282A4', '#0F172A', false, { mode: 'light', topAlpha: 0.22, midAlpha: 0.16, bottomAlpha: 0.12 }),
  p01('21', 'قوس الرمال الحمراء', 'Crimson Sandstone Arc', '#954C33', '#FFEDD5', true, { mode: 'dark', topAlpha: 0.28, midAlpha: 0.26, bottomAlpha: 0.28 }),
  p01('24', 'أضواء السديم البنفسجي', 'Violet Cosmic Sky', '#62626D', '#E9D5FF', true, { mode: 'dark', topAlpha: 0.28, midAlpha: 0.26, bottomAlpha: 0.32 }),
  p01('26', 'ضفاف النهر عند الشفق', 'Riverbend Twilight', '#705848', '#FDE68A', true, { mode: 'dark', topAlpha: 0.38, midAlpha: 0.26, bottomAlpha: 0.30 }),
  p01('27', 'بحيرة الجبال الزمردية', 'Alpine Emerald Tarn', '#61776E', '#CCFBF1', true, { mode: 'dark', topAlpha: 0.26, midAlpha: 0.28, bottomAlpha: 0.30 }),
  p01('28', 'حقول الخزامى والمروج', 'Lavender Dusk Field', '#575056', '#F3E8FF', true, { mode: 'dark', topAlpha: 0.22, midAlpha: 0.26, bottomAlpha: 0.32 }),
  p01('29', 'ذهبية السافانا الهادئة', 'Golden Savanna Horizon', '#514A1E', '#FEF08A', true, { mode: 'dark', topAlpha: 0.38, midAlpha: 0.24, bottomAlpha: 0.30 }),
  p01('30', 'أزهار الوادي البنفسجي', 'Violet Canyon Blossoms', '#73505F', '#FCE7F3', true, { mode: 'dark', topAlpha: 0.28, midAlpha: 0.26, bottomAlpha: 0.28 }),
  p01('31', 'ليلة المجرة والصحراء', 'Milky Way Desert Night', '#393C3D', '#E0F2FE', true, { mode: 'dark', topAlpha: 0.20, midAlpha: 0.22, bottomAlpha: 0.28 }),
  p01('32', 'فجر القمم الذهبية', 'Golden Ridge Sunrise', '#977A59', '#FEF3C7', true, { mode: 'dark', topAlpha: 0.44, midAlpha: 0.32, bottomAlpha: 0.30 }),
  p01('33', 'شمس الكثبان الصافية', 'Sunlit Sand Horizon', '#9E927B', '#FEF3C7', true, { mode: 'dark', topAlpha: 0.44, midAlpha: 0.36, bottomAlpha: 0.34 }),
  p01('34', 'نخيل الواحة الذهبية', 'Palm Oasis Sunset', '#817658', '#FDE68A', true, { mode: 'dark', topAlpha: 0.44, midAlpha: 0.30, bottomAlpha: 0.28 }),
  p01('35', 'لهيب الشفق الأحمر', 'Amber Canyon Dusk', '#B0734A', '#FFEDD5', true, { mode: 'dark', topAlpha: 0.34, midAlpha: 0.34, bottomAlpha: 0.34 }),
  p01('36', 'شفق القطب السماوي', 'Aurora Borealis Sky', '#47697B', '#99F6E4', true, { mode: 'dark', topAlpha: 0.22, midAlpha: 0.26, bottomAlpha: 0.32 }),
  p01('37', 'القمر وبحيرة الصنوبر', 'Moonlit Pine Lake', '#434349', '#E0F2FE', true, { mode: 'dark', topAlpha: 0.22, midAlpha: 0.24, bottomAlpha: 0.30 }),
  p01('38', 'نسيم الشاطئ الهادئ', 'Breezy Coast Horizon', '#9B948A', '#0F172A', false, { mode: 'light', topAlpha: 0.22, midAlpha: 0.16, bottomAlpha: 0.12 }),
  p01('39', 'انوار الشفق القطبي', 'Polar Lights Reflection', '#456071', '#A7F3D0', true, { mode: 'dark', topAlpha: 0.24, midAlpha: 0.26, bottomAlpha: 0.32 }),
  p01('40', 'سكون الغيوم الوردية', 'Serene Cloud Veil', '#B18C7A', '#FFF1F2', true, { mode: 'dark', topAlpha: 0.44, midAlpha: 0.36, bottomAlpha: 0.32 }),
  p01('41', 'ممر الأرز القديم', 'Ancient Cedar Path', '#5B4636', '#FDE68A', true, { mode: 'dark', topAlpha: 0.28, midAlpha: 0.24, bottomAlpha: 0.28 }),
  p01('42', 'ضباب الصباح الأخضر', 'Morning Forest Mist', '#616848', '#ECFDF5', true, { mode: 'dark', topAlpha: 0.34, midAlpha: 0.26, bottomAlpha: 0.32 }),
  p01('44', 'غروب الوادي الناري', 'Fiery Gorge Dusk', '#71613F', '#FEF08A', true, { mode: 'dark', topAlpha: 0.42, midAlpha: 0.26, bottomAlpha: 0.28 }),
  p01('45', 'سهل التلال المضيء', 'Sunbeam Valley Hills', '#786F4C', '#FEF3C7', true, { mode: 'dark', topAlpha: 0.42, midAlpha: 0.28, bottomAlpha: 0.32 }),
  p01('46', 'شمس السهل الذهبي', 'Golden Meadow Sunset', '#7B663F', '#FDE68A', true, { mode: 'dark', topAlpha: 0.42, midAlpha: 0.28, bottomAlpha: 0.32 }),
  p01('47', 'أحجار الوادي الهادئ', 'Warm Canyon Glow', '#63452E', '#FFEDD5', true, { mode: 'dark', topAlpha: 0.28, midAlpha: 0.24, bottomAlpha: 0.28 }),
  p01('48', 'منارات الليل الساكن', 'Night Sanctuary Glow', '#4A4638', '#FDE68A', true, { mode: 'dark', topAlpha: 0.30, midAlpha: 0.24, bottomAlpha: 0.28 }),
  p01('49', 'غسق الشواطئ الذهبية', 'Amber Shore Dusk', '#584629', '#FEF3C7', true, { mode: 'dark', topAlpha: 0.36, midAlpha: 0.24, bottomAlpha: 0.30 }),

  // ==========================================================================
  // PACK 02: إطارات كلاسيكية / Classic Frames (20 minimal framed cards)
  // ==========================================================================
  p02('94', 'photo_94_2026-12-10_09-27-36.webp', 'عاجي كلاسيكي مذهب', 'Classic Ivory Gold', '#F2EDE0', '#92400E', false, '#1E1B18', '#92400E', '#57534E'),
  p02('3', 'photo_3_2026-12-10_09-33-51.webp', 'نعناعي لؤلؤي ناعم', 'Soft Mint Frame', '#D5E2D3', '#065F46', false, '#052E23', '#047857', '#065F46'),
  p02('95', 'photo_95_2026-12-10_09-27-36.webp', 'رملي دافئ بإطار ذهبي', 'Warm Sand Frame', '#DDCCB0', '#78350F', false, '#291D0F', '#92400E', '#5C4024'),
  p02('84', 'photo_84_2026-12-10_09-27-36.webp', 'أخضر مريمي هادئ', 'Sage Mist Frame', '#B2C9AD', '#14532D', false, '#0A2917', '#166534', '#1E462E'),
  p02('2', 'photo_2_2026-12-10_09-33-51.webp', 'ذهبي ملكي لامع', 'Imperial Gold Frame', '#C59923', '#451A03', false, '#2B1102', '#5A2105', '#451A03', { topPct: 0.105, bottomPct: 0.105, sidePct: 0.12 }),
  p02('93', 'photo_93_2026-12-10_09-27-36.webp', 'وردي عتيق ناعم', 'Dusty Rose Frame', '#C69392', '#4C0519', false, '#2E0713', '#881337', '#581024'),
  p02('87', 'photo_87_2026-12-10_09-27-36.webp', 'خزامى كلاسيكي أنيق', 'Lilac Dusk Frame', '#A38AA8', '#3B0764', false, '#210638', '#4C1D95', '#3B0764'),
  p02('85', 'photo_85_2026-12-10_09-27-36.webp', 'طيني دافئ بإطار ذهبي', 'Terracotta Clay Frame', '#C17357', '#431407', false, '#290C04', '#5A1B08', '#431407'),
  p02('100', 'photo_100_2026-12-10_09-27-36.webp', 'زمردي داكن مذهب', 'Deep Emerald Frame', '#0A3823', '#FDE68A', true, '#FFFFFF', '#FDE68A', '#A7F3D0'),
  p02('1', 'photo_1_2026-12-10_09-33-51.webp', 'كحلي ليلي بإطار ذهبي', 'Midnight Navy Gold', '#111C37', '#FDE68A', true, '#FFFFFF', '#FDE68A', '#BAE6FD', { topPct: 0.095, bottomPct: 0.095, sidePct: 0.12 }),
  p02('92', 'photo_92_2026-12-10_09-27-36.webp', 'أزرق ملكي كلاسيكي', 'Royal Sapphire Frame', '#102A55', '#FDE68A', true, '#FFFFFF', '#FDE68A', '#BAE6FD'),
  p02('96', 'photo_96_2026-12-10_09-27-36.webp', 'فيروزي عميق أنيق', 'Deep Teal Frame', '#0B3C42', '#99F6E4', true, '#FFFFFF', '#5EEAD4', '#CCFBF1'),
  p02('97', 'photo_97_2026-12-10_09-27-36.webp', 'أرجواني ليلكي داكن', 'Imperial Plum Frame', '#311240', '#FDE68A', true, '#FFFFFF', '#FDE68A', '#E9D5FF'),
  p02('98', 'photo_98_2026-12-10_09-27-36.webp', 'عنابي فاخر مذهب', 'Burgundy Silk Frame', '#3A0914', '#FDE68A', true, '#FFFFFF', '#FDE68A', '#FECDD3'),
  p02('89', 'photo_89_2026-12-10_09-27-36.webp', 'فحمي كلاسيكي ذهبي', 'Obsidian Charcoal Gold', '#242424', '#FBBF24', true, '#FFFFFF', '#FDE68A', '#E5E7EB'),
  p02('83', 'photo_83_2026-12-10_09-27-36.webp', 'رمادي أردوازي فضي', 'Slate Silver Frame', '#333C43', '#E2E8F0', true, '#FFFFFF', '#FDE68A', '#CBD5E1'),
  p02('86', 'photo_86_2026-12-10_09-27-36.webp', 'بني كهرماني دافئ', 'Mahogany Amber Frame', '#50321E', '#FDE68A', true, '#FFFFFF', '#FDE68A', '#FED7AA'),
  p02('88', 'photo_88_2026-12-10_09-27-36.webp', 'نحاسي داكن مذهب', 'Russet Bronze Frame', '#6E2D16', '#FEF08A', true, '#FFFFFF', '#FDE68A', '#FFEDD5'),
  p02('90', 'photo_90_2026-12-10_09-27-36.webp', 'زيتوني حجري أنيق', 'Olive Slate Frame', '#3D4B37', '#FEF08A', true, '#FFFFFF', '#FDE68A', '#DCFCE7'),
  p02('91', 'photo_91_2026-12-10_09-27-36.webp', 'غابات الزيتون العميق', 'Forest Olive Frame', '#2B3A1C', '#FDE68A', true, '#FFFFFF', '#FDE68A', '#D9F99D'),

  // ==========================================================================
  // PACK 03: محاريب إسلامية / Islamic Arches (20 architectural arch cards)
  // ==========================================================================
  p03('09', '09.webp', 'محراب الرقّ العاجي', 'Ivory Parchment Mihrab', '#F9F5EB', '#92400E', false, '#1C1917', '#92400E', '#57534E', { topPct: 0.205, bottomPct: 0.075, sidePct: 0.175 }),
  p03('07', '07.webp', 'محراب الورد المعتق', 'Dusty Rose Mihrab', '#E5BFB8', '#881337', false, '#310915', '#881337', '#581024', { topPct: 0.20, bottomPct: 0.07, sidePct: 0.17 }),
  p03('70', 'photo_70_2026-12-10_09-27-36.webp', 'محراب العاج المذهب', 'Ivory Gold Mihrab', '#FBF9F4', '#92400E', false, '#1C1917', '#92400E', '#57534E', { topPct: 0.265, bottomPct: 0.125, sidePct: 0.18 }),
  p03('68', 'photo_68_2026-12-10_09-27-36.webp', 'محراب الذهب الأندلسي', 'Golden Andalusian Arch', '#DBB764', '#451A03', false, '#291202', '#682D05', '#451A03', { topPct: 0.265, bottomPct: 0.125, sidePct: 0.18 }),
  p03('73', 'photo_73_2026-12-10_09-27-36.webp', 'محراب الورد والرخام', 'Blush Pearl Mihrab', '#E0AE9F', '#6B122C', false, '#310915', '#881337', '#581024', { topPct: 0.24, bottomPct: 0.125, sidePct: 0.175 }),
  p03('2', 'photo_2_2026-12-10_09-27-36.webp', 'محراب السماء والزخارف', 'Sky Trellis Mihrab', '#6FB8D2', '#082F49', false, '#062438', '#0C4A6E', '#082F49', { topPct: 0.315, bottomPct: 0.125, sidePct: 0.18 }),
  p03('01', '01.webp', 'محراب الزيتون المذهب', 'Olive Gold Mihrab', '#637049', '#FDE68A', true, '#FFFFFF', '#FDE68A', '#DCFCE7', { topPct: 0.315, bottomPct: 0.105, sidePct: 0.17 }, { mode: 'dark', topAlpha: 0.14, midAlpha: 0.18, bottomAlpha: 0.10 }),
  p03('02', '02.webp', 'محراب العنبر الذهبي', 'Warm Amber Mihrab', '#B6722B', '#FEF08A', true, '#FFFFFF', '#FEF08A', '#FFEDD5', { topPct: 0.31, bottomPct: 0.095, sidePct: 0.17 }, { mode: 'dark', topAlpha: 0.22, midAlpha: 0.26, bottomAlpha: 0.14 }),
  p03('03', '03.webp', 'محراب الأرجوان الملكي', 'Royal Plum Mihrab', '#3B1547', '#FDE68A', true, '#FFFFFF', '#FDE68A', '#E9D5FF', { topPct: 0.285, bottomPct: 0.11, sidePct: 0.175 }),
  p03('04', '04.webp', 'محراب الطاووس الفيروزي', 'Peacock Teal Mihrab', '#045A63', '#FEF08A', true, '#FFFFFF', '#FEF08A', '#CCFBF1', { topPct: 0.215, bottomPct: 0.085, sidePct: 0.18 }),
  p03('05', '05.webp', 'محراب السماء الكحلية', 'Midnight Navy Mihrab', '#101F34', '#FDE68A', true, '#FFFFFF', '#FDE68A', '#BAE6FD', { topPct: 0.305, bottomPct: 0.085, sidePct: 0.17 }),
  p03('06', '06.webp', 'محراب الياقوت القرمزي', 'Crimson Garnet Mihrab', '#4E0C16', '#FDE68A', true, '#FFFFFF', '#FDE68A', '#FECDD3', { topPct: 0.28, bottomPct: 0.065, sidePct: 0.17 }),
  p03('08', '08.webp', 'محراب الزمرد المخملي', 'Pine Emerald Mihrab', '#0B3621', '#FDE68A', true, '#FFFFFF', '#FDE68A', '#A7F3D0', { topPct: 0.275, bottomPct: 0.085, sidePct: 0.17 }),
  p03('10', '10.webp', 'محراب اللازورد السماوي', 'Royal Sapphire Mihrab', '#124276', '#FDE68A', true, '#FFFFFF', '#FDE68A', '#BAE6FD', { topPct: 0.285, bottomPct: 0.105, sidePct: 0.175 }),
  p03('59', 'photo_59_2026-12-10_09-27-36.webp', 'محراب الروضة الزمردي', 'Emerald Sanctuary Arch', '#0F614A', '#FDE68A', true, '#FFFFFF', '#FDE68A', '#A7F3D0'),
  p03('67', 'photo_67_2026-12-10_09-27-36.webp', 'محراب الفيروز المذهب', 'Turquoise Mosaic Arch', '#027E85', '#FEF08A', true, '#FFFFFF', '#FDE68A', '#CCFBF1'),
  p03('69', 'photo_69_2026-12-10_09-27-36.webp', 'محراب القرمز الملكي', 'Royal Crimson Mihrab', '#620E24', '#FDE68A', true, '#FFFFFF', '#FDE68A', '#FECDD3'),
  p03('71', 'photo_71_2026-12-10_09-27-36.webp', 'محراب الليل والفحم', 'Obsidian Slate Mihrab', '#242423', '#FBBF24', true, '#FFFFFF', '#FDE68A', '#E2E8F0'),
  p03('72', 'photo_72_2026-12-10_09-27-36.webp', 'محراب الأرجوان المذهب', 'Amethyst Twilight Arch', '#461865', '#FDE68A', true, '#FFFFFF', '#FDE68A', '#E9D5FF'),
  p03('75', 'photo_75_2026-12-10_09-27-36.webp', 'محراب اللازورد السماوي الداكن', 'Sapphire Night Mihrab', '#24245B', '#FDE68A', true, '#FFFFFF', '#FDE68A', '#BAE6FD'),

  // ==========================================================================
  // PACK 04: لوحات مزخرفة / Ornate Borders (20 illuminated ornate frames)
  // ==========================================================================
  p04('15', 'photo_15_2026-12-10_09-33-51.webp', 'رق المخطوطة العاجي', 'Ivory Scroll Frame', '#F8F4E9', '#854D0E', false, '#1F1B14', '#92400E', '#57534E', { topPct: 0.115, bottomPct: 0.115, sidePct: 0.14 }),
  p04('11', 'photo_11_2026-12-10_09-33-51.webp', 'إطار الرق المذهب العتيق', 'Parchment Gold Leaf', '#F3E7D0', '#78350F', false, '#291A0C', '#92400E', '#5C4024', { topPct: 0.115, bottomPct: 0.115, sidePct: 0.14 }),
  p04('76', 'photo_76_2026-12-10_09-27-36.webp', 'لوحة الزخرف الدمشقي', 'Damascus Filigree Frame', '#F8E8CA', '#78350F', false, '#29190A', '#92400E', '#6B421C', { topPct: 0.205, bottomPct: 0.205, sidePct: 0.17 }),
  p04('77', 'photo_77_2026-12-10_09-27-36.webp', 'قوس المخطوطة الذهبية', 'Scalloped Gold Manuscript', '#F9E9CD', '#7C2D12', false, '#291709', '#9A3412', '#6B3418', { topPct: 0.225, bottomPct: 0.145, sidePct: 0.18 }),
  p04('12', 'photo_12_2026-12-10_09-33-51.webp', 'زخارف الورد الفارسي', 'Blush Floral Arabesque', '#E8C7C2', '#6B122C', false, '#310B16', '#881337', '#581024', { topPct: 0.165, bottomPct: 0.175, sidePct: 0.165 }),
  p04('61', 'photo_61_2026-12-10_09-27-36.webp', 'لوحة الياسمين الأخضر', 'Jasmine Sage Border', '#B3CBA9', '#064E3B', false, '#062E22', '#065F46', '#14532D', { topPct: 0.13, bottomPct: 0.135, sidePct: 0.145 }),
  p04('5', 'photo_5_2026-12-10_09-33-51.webp', 'إطار المرجان المزخرف', 'Coral Bloom Border', '#E8997F', '#5A1B08', false, '#2C0B04', '#7C2D12', '#5A1B08', { topPct: 0.12, bottomPct: 0.125, sidePct: 0.15 }),
  p04('19', 'photo_19_2026-12-10_09-33-51.webp', 'أوراق الزيتون والبردي', 'Sage Leaf Botanical', '#91AA8C', '#052E16', false, '#0A2916', '#14532D', '#1E462E', { topPct: 0.175, bottomPct: 0.095, sidePct: 0.145 }),
  p04('10', 'photo_10_2026-12-10_09-33-51.webp', 'حاشية الخزامى الفضية', 'Lavender Silver Foil', '#8F7C9C', '#2E1065', false, '#1B073D', '#3B0764', '#2E1065', { topPct: 0.105, bottomPct: 0.105, sidePct: 0.135 }),
  p04('14', 'photo_14_2026-12-10_09-33-51.webp', 'لوحة اللازورد والأزرق', 'Slate Azure Arabesque', '#476A80', '#FDE68A', true, '#FFFFFF', '#FDE68A', '#E0F2FE', { topPct: 0.12, bottomPct: 0.12, sidePct: 0.145 }),
  p04('6', 'photo_6_2026-12-10_09-33-51.webp', 'حاشية الزيتون المذهبة', 'Olive Vine Illuminated', '#5C693C', '#FEF08A', true, '#FFFFFF', '#FDE68A', '#ECFCCB', { topPct: 0.12, bottomPct: 0.125, sidePct: 0.14 }),
  p04('13', 'photo_13_2026-12-10_09-33-51.webp', 'نقش الفخار والعقيق', 'Terracotta Vine Frame', '#8D3B2C', '#FEF08A', true, '#FFFFFF', '#FDE68A', '#FFEDD5', { topPct: 0.15, bottomPct: 0.155, sidePct: 0.155 }),
  p04('16', 'photo_16_2026-12-10_09-33-51.webp', 'بستان الزمرد والأوراق', 'Emerald Botanical Frame', '#124C32', '#FDE68A', true, '#FFFFFF', '#FDE68A', '#A7F3D0', { topPct: 0.185, bottomPct: 0.18, sidePct: 0.16 }),
  p04('7', 'photo_7_2026-12-10_09-33-51.webp', 'فسيفساء الفيروز الداكن', 'Deep Teal Filigree', '#134A51', '#FDE68A', true, '#FFFFFF', '#99F6E4', '#CCFBF1', { topPct: 0.15, bottomPct: 0.155, sidePct: 0.145 }),
  p04('9', 'photo_9_2026-12-10_09-33-51.webp', 'روضة النخيل والذهب', 'Forest Green Gold Foil', '#19462A', '#FDE68A', true, '#FFFFFF', '#FDE68A', '#BBF7D0', { topPct: 0.12, bottomPct: 0.125, sidePct: 0.135 }),
  p04('8', 'photo_8_2026-12-10_09-33-51.webp', 'ياقوت الحرير المزخرف', 'Crimson Brocade Frame', '#7B111E', '#FDE68A', true, '#FFFFFF', '#FDE68A', '#FECDD3', { topPct: 0.11, bottomPct: 0.115, sidePct: 0.13 }),
  p04('20', 'photo_20_2026-12-10_09-33-51.webp', 'نقش القرمز الأندلسي', 'Garnet Corner Filigree', '#5E101F', '#FDE68A', true, '#FFFFFF', '#FDE68A', '#FECDD3', { topPct: 0.15, bottomPct: 0.16, sidePct: 0.145 }),
  p04('18', 'photo_18_2026-12-10_09-33-51.webp', 'سجادة الليل الفارسية', 'Midnight Navy Ornament', '#142339', '#FDE68A', true, '#FFFFFF', '#FDE68A', '#BAE6FD', { topPct: 0.095, bottomPct: 0.10, sidePct: 0.135 }),
  p04('17', 'photo_17_2026-12-10_09-33-51.webp', 'إطار الأوبسيديان الفضي', 'Obsidian Silver Filigree', '#1B1E23', '#FDE68A', true, '#FFFFFF', '#E2E8F0', '#CBD5E1', { topPct: 0.095, bottomPct: 0.10, sidePct: 0.13 }),
  p04('99', 'photo_99_2026-12-10_09-27-36.webp', 'مخطوطة اللازورد الملكي', 'Sapphire Gold Manuscript', '#0C1B34', '#FDE68A', true, '#FFFFFF', '#FDE68A', '#BAE6FD', { topPct: 0.115, bottomPct: 0.12, sidePct: 0.145 }),

  // ==========================================================================
  // PACK 05: تحت الماء / Underwater (20 underwater ocean photographs)
  // ==========================================================================
  p05('1', 'photo_1_2026-12-10_13-52-12.webp', 'السلحفاة البحرية وغابة الأعشاب', 'Sea Turtle & Kelp Forest', '#495A45', '#D1FAE5', true, { mode: 'dark', topAlpha: 0.42, midAlpha: 0.30, bottomAlpha: 0.28 }),
  p05('2', 'photo_2_2026-12-10_13-52-12.webp', 'أسراب القرش المطرقي في الأعماق', 'Hammerhead Sharks Deep', '#18486E', '#BAE6FD', true, { mode: 'dark', topAlpha: 0.38, midAlpha: 0.24, bottomAlpha: 0.20 }),
  p05('3', 'photo_3_2026-12-10_13-52-12.webp', 'أسماك المهرج وشقائق النعمان', 'Clownfish & Anemone', '#766859', '#FFEDD5', true, { mode: 'dark', topAlpha: 0.38, midAlpha: 0.36, bottomAlpha: 0.32 }),
  p05('4', 'photo_4_2026-12-10_13-52-12.webp', 'الأخطبوط الأحمر بين الشعاب', 'Crimson Octopus Reef', '#343F3D', '#FFEDD5', true, { mode: 'dark', topAlpha: 0.30, midAlpha: 0.24, bottomAlpha: 0.26 }),
  p05('5', 'photo_5_2026-12-10_13-52-12.webp', 'الحوت الأحدب وصغيره في الزرقة', 'Humpback Whale & Calf', '#235584', '#BAE6FD', true, { mode: 'dark', topAlpha: 0.36, midAlpha: 0.26, bottomAlpha: 0.22 }),
  p05('6', 'photo_6_2026-12-10_13-52-12.webp', 'مروحة البحر والشعاب المرجانية', 'Coral Wall & Sea Fan', '#334D65', '#FECDD3', true, { mode: 'dark', topAlpha: 0.36, midAlpha: 0.26, bottomAlpha: 0.26 }),
  p05('7', 'photo_7_2026-12-10_13-52-12.webp', 'أسماك الرقيطة فوق الرمال المضيئة', 'Spotted Rays & White Sand', '#5C8D9A', '#E0F2FE', true, { mode: 'dark', topAlpha: 0.42, midAlpha: 0.38, bottomAlpha: 0.48 }),
  p05('8', 'photo_8_2026-12-10_13-52-12.webp', 'قناديل البحر تحت أشعة الشمس', 'Golden Jellyfish Sunbeams', '#607064', '#FEF3C7', true, { mode: 'dark', topAlpha: 0.44, midAlpha: 0.36, bottomAlpha: 0.26 }),
  p05('9', 'photo_9_2026-12-10_13-52-13.webp', 'دوامة الأسماك الفضية المهيبة', 'Silver Fish Vortex', '#386077', '#E0F2FE', true, { mode: 'dark', topAlpha: 0.42, midAlpha: 0.32, bottomAlpha: 0.24 }),
  p05('10', 'photo_10_2026-12-10_13-52-13.webp', 'القرش الأبيض تحت سطح الماء', 'Great White Beneath Waves', '#29557E', '#BAE6FD', true, { mode: 'dark', topAlpha: 0.38, midAlpha: 0.28, bottomAlpha: 0.24 }),
  p05('11', 'photo_11_2026-12-10_13-52-13.webp', 'سمكة الأسد بين المرجان الداكن', 'Lionfish Deep Coral', '#26282C', '#FFEDD5', true, { mode: 'dark', topAlpha: 0.22, midAlpha: 0.24, bottomAlpha: 0.24 }),
  p05('12', 'photo_12_2026-12-10_13-52-13.webp', 'ثعبان الموراي في كهف المرجان', 'Moray Eel Coral Cave', '#534D3C', '#FEF3C7', true, { mode: 'dark', topAlpha: 0.32, midAlpha: 0.26, bottomAlpha: 0.38 }),
  p05('13', 'photo_13_2026-12-10_13-52-13.webp', 'الدلافين المرحة تحت أشعة النور', 'Playful Dolphins Under Sun', '#638E97', '#E0F2FE', true, { mode: 'dark', topAlpha: 0.48, midAlpha: 0.38, bottomAlpha: 0.38 }),
  p05('14', 'photo_14_2026-12-10_13-52-13.webp', 'سلحفاة الشعاب المرجانية المضيئة', 'Sunlit Reef & Sea Turtle', '#52797D', '#CCFBF1', true, { mode: 'dark', topAlpha: 0.48, midAlpha: 0.36, bottomAlpha: 0.30 }),
  p05('15', 'photo_15_2026-12-10_13-52-13.webp', 'تلة المرجان والأسماك الذهبية', 'Golden Anthias Coral Spire', '#4F6D69', '#FEF08A', true, { mode: 'dark', topAlpha: 0.44, midAlpha: 0.32, bottomAlpha: 0.32 }),
  p05('16', 'photo_16_2026-12-10_13-52-13.webp', 'شيطان البحر العملاق تحت الضوء', 'Giant Manta Ray Glow', '#5EABC8', '#082F49', false, { mode: 'light', topAlpha: 0.16, midAlpha: 0.34, bottomAlpha: 0.38 }),
  p05('17', 'photo_17_2026-12-10_13-52-13.webp', 'بستان المرجان وأسماك المهرج', 'Vibrant Reef & Clownfish', '#64736F', '#FFEDD5', true, { mode: 'dark', topAlpha: 0.48, midAlpha: 0.36, bottomAlpha: 0.30 }),
  p05('18', 'photo_18_2026-12-10_13-52-13.webp', 'أسد البحر في غابة العشب البحري', 'Sea Lion Kelp Sanctuary', '#62704C', '#FEF3C7', true, { mode: 'dark', topAlpha: 0.46, midAlpha: 0.34, bottomAlpha: 0.36 }),
  p05('19', 'photo_19_2026-12-10_13-52-13.webp', 'كرة الأسماك تحت السطح الفيروزي', 'Fish School Turquoise Dome', '#4F8E9A', '#CCFBF1', true, { mode: 'dark', topAlpha: 0.48, midAlpha: 0.38, bottomAlpha: 0.36 }),
  p05('21', 'photo_21_2026-12-10_13-52-13.webp', 'أسماك الرقيطة في البحيرة الصافية', 'Lagoon Rays Crystal Water', '#8EB9C4', '#082F49', false, { mode: 'light', topAlpha: 0.18, midAlpha: 0.36, bottomAlpha: 0.22 }),
];

const PHOTO_SPEC_MAP = new Map<string, PhotoSpec>(PHOTO_SPECS.map((s) => [s.id, s]));

export interface PhotoShareDesignMeta extends Omit<ShareDesignMeta, 'id'> {
  id: PhotoShareDesignId;
  pack: PhotoPackId;
  isDark: boolean;
}

export const PHOTO_SHARE_CARD_DESIGNS: PhotoShareDesignMeta[] = PHOTO_SPECS.map((spec) => ({
  id: spec.id,
  pack: spec.pack,
  nameAr: spec.nameAr,
  nameEn: spec.nameEn,
  descAr: spec.descAr,
  descEn: spec.descEn,
  previewColors: [spec.bgHex, spec.accentHex, spec.inkPrimary],
  isDark: spec.isDark,
}));

export const DARK_PHOTO_SHARE_DESIGN_IDS: PhotoShareDesignId[] = PHOTO_SPECS.filter(
  (s) => s.isDark
).map((s) => s.id);

export function isPhotoShareDesignId(id: string): id is PhotoShareDesignId {
  return PHOTO_SPEC_MAP.has(id);
}

export function getPhotoDesignPack(id: string): PhotoPackId | null {
  return PHOTO_SPEC_MAP.get(id)?.pack || null;
}

export function getPhotoDesignRawUrl(id: string): string {
  return PHOTO_SPEC_MAP.get(id)?.url || '';
}

export function getPhotoDesignThumbUrl(id: string): string {
  const raw = PHOTO_SPEC_MAP.get(id)?.url || '';
  return raw ? raw.replace('/assets/share_cards/', '/assets/share_cards_thumbs/') : '';
}

export function getPhotoDesignFrameInsets(id: string): PhotoFrameInsets | null {
  return PHOTO_SPEC_MAP.get(id)?.insets || null;
}

export function getPhotoDesignScrim(id: string): PhotoScrimConfig | null {
  return PHOTO_SPEC_MAP.get(id)?.scrim || null;
}

export function getPhotoDesignScrimCss(id: string): string | null {
  const scrim = PHOTO_SPEC_MAP.get(id)?.scrim;
  if (!scrim) return null;
  if (scrim.mode === 'light') {
    return `linear-gradient(180deg, rgba(255,255,255,${scrim.topAlpha}) 0%, rgba(255,255,255,${scrim.midAlpha}) 48%, rgba(255,255,255,${scrim.bottomAlpha}) 100%)`;
  }
  return `linear-gradient(180deg, rgba(5,10,20,${scrim.topAlpha}) 0%, rgba(5,10,20,${scrim.midAlpha}) 48%, rgba(5,10,20,${scrim.bottomAlpha}) 100%)`;
}

export function getPhotoDesignTypographyTheme(designId: PhotoShareDesignId): DesignTypographyTheme {
  const spec = PHOTO_SPEC_MAP.get(designId) || PHOTO_SPECS[0];
  if (!spec.isDark) {
    return {
      bismillahColor: spec.inkAccent,
      bismillahShadow: 'rgba(255, 255, 255, 0.72)',
      badgeBgStops: ['rgba(255, 255, 255, 0.90)', 'rgba(255, 255, 255, 0.96)', 'rgba(255, 255, 255, 0.86)'],
      badgeBorder: spec.inkAccent,
      badgeInnerLine: 'rgba(255, 255, 255, 0.7)',
      badgeStarColor: spec.inkAccent,
      badgeTextColor: spec.inkPrimary,
      titleColor: spec.inkAccent,
      titleShadow: 'rgba(255, 255, 255, 0.65)',
      bodyColor: spec.inkPrimary,
      highlightColor: spec.inkAccent,
      highlightShadow: 'rgba(255, 255, 255, 0.65)',
      bulletColor: spec.inkMuted,
      bodyShadow: 'rgba(255, 255, 255, 0.55)',
      sourceDividerColor: `${spec.inkAccent}66`,
      sourceColor: spec.inkMuted,
      footerLineColor: `${spec.inkAccent}66`,
      footerStarFill: spec.inkAccent,
      footerStarStroke: '#FFFFFF',
      brandColor: spec.inkPrimary,
      brandShadow: 'rgba(255, 255, 255, 0.72)',
      subtitleColor: spec.inkMuted,
    };
  }

  return {
    bismillahColor: spec.inkAccent,
    bismillahShadow: 'rgba(0, 0, 0, 0.62)',
    badgeBgStops: ['rgba(10, 16, 28, 0.52)', 'rgba(15, 23, 42, 0.44)', 'rgba(10, 16, 28, 0.56)'],
    badgeBorder: `${spec.inkAccent}99`,
    badgeInnerLine: 'rgba(255, 255, 255, 0.2)',
    badgeStarColor: spec.inkAccent,
    badgeTextColor: '#FFFFFF',
    titleColor: spec.inkAccent,
    titleShadow: 'rgba(0, 0, 0, 0.65)',
    bodyColor: '#FFFFFF',
    highlightColor: spec.inkAccent,
    highlightShadow: 'rgba(0, 0, 0, 0.55)',
    bulletColor: '#F8FAFC',
    bodyShadow: 'rgba(0, 0, 0, 0.65)',
    sourceDividerColor: 'rgba(255, 255, 255, 0.36)',
    sourceColor: spec.inkAccent,
    footerLineColor: 'rgba(255, 255, 255, 0.38)',
    footerStarFill: spec.inkAccent,
    footerStarStroke: 'rgba(255, 255, 255, 0.65)',
    brandColor: spec.inkAccent,
    brandShadow: 'rgba(0, 0, 0, 0.75)',
    subtitleColor: 'rgba(255, 255, 255, 0.88)',
  };
}

// ============================================================================
// IMAGE ASSET PRELOADING & CANVAS BACKDROP RENDERING
// ============================================================================

const photoElementCache = new Map<string, HTMLImageElement>();
const photoLoadPromiseCache = new Map<string, Promise<HTMLImageElement | null>>();
const prewarmedThumbUrls = new Set<string>();
let photoThumbsPrewarmPromise: Promise<void> | null = null;

export function prewarmPhotoShareThumbnails(priorityPack?: PhotoPackId): Promise<void> {
  if (typeof Image === 'undefined') return Promise.resolve();
  if (photoThumbsPrewarmPromise && !priorityPack) return photoThumbsPrewarmPromise;

  const orderedSpecs = priorityPack
    ? [
        ...PHOTO_SPECS.filter((s) => s.pack === priorityPack),
        ...PHOTO_SPECS.filter((s) => s.pack !== priorityPack),
      ]
    : PHOTO_SPECS;

  const pendingUrls = orderedSpecs
    .map((s) => getPhotoDesignThumbUrl(s.id))
    .filter((u) => u && !prewarmedThumbUrls.has(u));

  if (pendingUrls.length === 0) return Promise.resolve();

  const run = (async () => {
    const batchSize = 8;
    for (let i = 0; i < pendingUrls.length; i += batchSize) {
      const batch = pendingUrls.slice(i, i + batchSize);
      await Promise.all(
        batch.map(
          (url) =>
            new Promise<void>((resolve) => {
              if (prewarmedThumbUrls.has(url)) {
                resolve();
                return;
              }
              prewarmedThumbUrls.add(url);
              const img = new Image();
              img.onload = () => {
                if (typeof img.decode === 'function') {
                  img.decode().catch(() => {}).finally(resolve);
                } else {
                  resolve();
                }
              };
              img.onerror = () => resolve();
              img.src = url;
            })
        )
      );
    }
  })();

  if (!priorityPack) {
    photoThumbsPrewarmPromise = run;
  }
  return run;
}

export function preloadPhotoShareAsset(designId: ShareDesignId): Promise<HTMLImageElement | null> {
  if (!isPhotoShareDesignId(designId)) return Promise.resolve(null);
  const url = getPhotoDesignRawUrl(designId);
  if (!url || typeof Image === 'undefined') return Promise.resolve(null);

  const cachedImg = photoElementCache.get(url);
  if (cachedImg && cachedImg.complete && cachedImg.naturalWidth > 0) {
    return Promise.resolve(cachedImg);
  }

  const existing = photoLoadPromiseCache.get(url);
  if (existing) return existing;

  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      photoElementCache.set(url, img);
      resolve(img);
    };
    img.onerror = () => {
      photoLoadPromiseCache.delete(url);
      resolve(null);
    };
    img.src = url;
  });

  photoLoadPromiseCache.set(url, promise);
  return promise;
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  targetW: number,
  targetH: number
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;

  const targetRatio = targetW / targetH;
  const imgRatio = iw / ih;
  let sx = 0;
  let sy = 0;
  let sw = iw;
  let sh = ih;

  if (imgRatio > targetRatio) {
    sw = ih * targetRatio;
    sx = (iw - sw) / 2;
  } else if (imgRatio < targetRatio) {
    sh = iw / targetRatio;
    sy = (ih - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
}

export function drawPhotoShareBackdropAndFrame(
  ctx: CanvasRenderingContext2D,
  designId: ShareDesignId,
  width: number,
  height: number
): boolean {
  if (!isPhotoShareDesignId(designId)) return false;
  const spec = PHOTO_SPEC_MAP.get(designId);
  if (!spec) return false;

  // Fill exact calibrated base color immediately as guaranteed background
  ctx.fillStyle = spec.bgHex;
  ctx.fillRect(0, 0, width, height);

  const cachedImg = photoElementCache.get(spec.url);
  if (cachedImg && cachedImg.complete && cachedImg.naturalWidth > 0) {
    drawImageCover(ctx, cachedImg, width, height);
  }

  if (spec.scrim) {
    const scrimGrad = ctx.createLinearGradient(0, 0, 0, height);
    if (spec.scrim.mode === 'light') {
      scrimGrad.addColorStop(0, `rgba(255, 255, 255, ${spec.scrim.topAlpha})`);
      scrimGrad.addColorStop(0.48, `rgba(255, 255, 255, ${spec.scrim.midAlpha})`);
      scrimGrad.addColorStop(1, `rgba(255, 255, 255, ${spec.scrim.bottomAlpha})`);
    } else {
      scrimGrad.addColorStop(0, `rgba(5, 10, 20, ${spec.scrim.topAlpha})`);
      scrimGrad.addColorStop(0.48, `rgba(5, 10, 20, ${spec.scrim.midAlpha})`);
      scrimGrad.addColorStop(1, `rgba(5, 10, 20, ${spec.scrim.bottomAlpha})`);
    }
    ctx.fillStyle = scrimGrad;
    ctx.fillRect(0, 0, width, height);
  }

  return true;
}
