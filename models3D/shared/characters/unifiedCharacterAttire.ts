import type {
  FemaleOutfitStyle,
  FootwearStyle,
  MaleFacialHairStyle,
  MaleHeadgearStyle,
  MaleOutfitStyle,
} from './haramCharacters3D';

export type AttireSceneZone =
  | 'mataf_masa_ritual'
  | 'haram_plaza'
  | 'nabawi_dominant'
  | 'hajj_ihram_ritual'
  | 'hajj_post_tahallul';

export interface CulturalAttireInput {
  seed: number;
  isFemale: boolean;
  isChild?: boolean;
  zone: AttireSceneZone;
  /** Override Ihram probability for mixed zones (0..1). */
  ihramRate?: number;
  /** True when inside a mosque, on Hasawat/prayer carpets, or performing Tawaf/Sa'i/Salah. */
  isIndoorOrRitualNoShoes: boolean;
  /** Optional previous agent's signature to prevent adjacent visual cloning. */
  prevSignature?: string;
}

export interface CulturalAttireResult {
  isIhram: boolean;
  maleOutfit: MaleOutfitStyle;
  maleHeadgear: MaleHeadgearStyle;
  femaleStyle: FemaleOutfitStyle;
  facialHair: MaleFacialHairStyle;
  footwear: FootwearStyle;
  barefoot: boolean;
  /** Light indoor socks allowed ONLY for everyday non-ihram indoor visitors (rendered cleanly without shoe soles). */
  wearingSocks: boolean;
  shortSleeves: boolean;
  hasTaqiyah: boolean;
  usesGhutra: boolean;
  usesBatikTexture: boolean;
  hasKameezSkirt: boolean;
  hasSarongWrap: boolean;
  hasDjellabaHood: boolean;
  garmentHex: number;
  shirtOrJacketHex: number;
  pantsHex: number;
  sarongHex: number;
  headgearHex: number;
  taqiyahHex: number;
  shoeHex: number;
  sockHex: number;
  culturalGroup:
    | 'ihram'
    | 'gulf_thobe'
    | 'arab_galabiya'
    | 'maghrebi_djellaba'
    | 'modern_western'
    | 'south_asian'
    | 'se_asian'
    | 'african_turkish'
    | 'female_abaya'
    | 'female_jilbab'
    | 'female_ihram';
  signature: string;
}

function hashUint(n: number): number {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return (x ^ (x >>> 16)) >>> 0;
}

function pick<T>(arr: readonly T[], h: number): T {
  return arr[h % arr.length];
}

// 1. Gulf Thobe tones (clean white, off-white, sand beige, stone grey, muted navy/charcoal)
const GULF_THOBE_TONES = [0xf8fafc, 0xf4f1ea, 0xebe4d5, 0xded6c5, 0x9aa3ad, 0x293b52, 0x4b5563];
// 2. Diverse Arab Galabiyas (Egyptian, Sudanese, Levantine) & Maghrebi Djellaba tones
const ARAB_GALABIYA_TONES = [0xf5f2eb, 0xe8dfd0, 0xd8cbb8, 0x8b7e6d, 0x4a5b6c, 0x5d534a, 0x6b7280];
const MAGHREBI_DJELLABA_TONES = [0xeae3d2, 0xc8bca6, 0x8e7c64, 0x4d5963, 0x5f5549, 0x3b444f];
// 3. Modern & Formal modest everyday palettes
const MODERN_SHIRT_TONES = [0xf4f6f8, 0xdbe6f2, 0x9fb3c8, 0x5c6f82, 0x435366, 0x3c6e68, 0x6e757d, 0xb8b2a6];
const MODERN_TSHIRT_TONES = [0x475e75, 0x5b6b7a, 0x3f6e5c, 0x6b7280, 0xe8ecef, 0x5e5470, 0x8c6449, 0x374151];
const MODERN_TROUSER_TONES = [0x1f2937, 0x334155, 0x3f3f46, 0x57534e, 0x2c3038, 0x47423c];
const MODERN_JEANS_TONES = [0x243b55, 0x2d4a6b, 0x1e2530, 0x36495e];
const SUIT_TONES = [0x1e293b, 0x1e3050, 0x27272a, 0x3a3f47, 0x33302e];
const TRACKSUIT_TONES = [0x334155, 0x253852, 0x262930, 0x475569, 0x3a4d47];
// 4. South Asian (India/Pakistan/Bangladesh) Shalwar Kameez tones
const SOUTH_ASIAN_KAMEEZ_TONES = [0xf6f6f2, 0xd9e8f5, 0xd9e4dc, 0xe6decb, 0xc7ccd1, 0x6f8091, 0x5c6e64, 0x82786a];
const SOUTH_ASIAN_SHALWAR_TONES = [0xf4f3ef, 0xe8e4da, 0xdadfe4, 0x4b5563, 0x374151];
// 5. SE Asian (Indonesia/Malaysia) Batik & Baju Melayu + Sarong tones
const SE_ASIAN_BATIK_TINTS = [0x9a714d, 0x5f7488, 0x6e7e67, 0x876359, 0x736980, 0xb4966e, 0x4b6375];
const SE_ASIAN_BAJU_TONES = [0xf4f4f0, 0x355c7d, 0x3d6b5e, 0x5c5373, 0x7d4e57, 0x4b5563, 0x8b6f4e];
const SE_ASIAN_SARONG_TINTS = [0x6e8599, 0x6b846d, 0x99706b, 0x8d7d63, 0x5a6978, 0x7e6d85];
// 6. African & Turkish modest palettes
const AFRICAN_KAFTAN_TONES = [0xe8e2d5, 0x3b5978, 0x7a5c43, 0x496559, 0x5f5470, 0x2b3e55, 0x8e795e];
const TURKISH_MODERN_SHIRT_TONES = [0x445363, 0x5c646d, 0x3b5249, 0x6d5b4f, 0x2e3b4e, 0xd8dce0];
// 7. Female Abaya, colored Jilbab, and Hijab/Khimar tones
const FEMALE_BLACK_ABAYA_TONES = [0x14151a, 0x181920, 0x1c1d24, 0x16171d, 0x20222b];
const FEMALE_JILBAB_COLOR_TONES = [
  0x2c3e50, // muted navy
  0x3b4d3e, // modest olive
  0x4f4352, // muted plum
  0x5c4742, // warm umber
  0x4a5562, // slate blue
  0x61444a, // muted burgundy
  0x6b6257, // taupe
  0x2f3b40, // deep teal-slate
];
const FEMALE_DARK_HIJAB_TONES = [0x16171e, 0x1a1c24, 0x1d1e26, 0x14151a];
const FEMALE_COLORED_HIJAB_TONES = [
  0x1d232b, 0xebe6dc, 0xcfc4b4, 0x8c8175, 0x556270, 0x4f5d52, 0x6b565c, 0x3b4958,
];
const FEMALE_IHRAM_TONES = [0xfbfbfa, 0xfaf9f5, 0xf6f5f0];

const TAQIYAH_TONES = [0xf8fafc, 0xf0eadc, 0xdde3ea, 0xe6dfd0, 0x2e3440];
const SNEAKER_TONES = [0xe5e7eb, 0x334155, 0x1e293b, 0x64748b];
const DRESS_SHOE_TONES = [0x18181b, 0x3f2718, 0x1e293b];
const SOCK_TONES = [0x1f242d, 0x2b303a, 0x3e4450, 0x524e48, 0xd6d9de];

function pickCulturalSingle(
  salt: number,
  input: CulturalAttireInput
): CulturalAttireResult {
  const h0 = hashUint(salt * 2654435761 + (input.isFemale ? 101 : 17));
  const h1 = hashUint(salt * 1597334677 + 73);
  const h2 = hashUint(salt * 2246822519 + 199);
  const h3 = hashUint(salt * 3266489917 + 313);
  const h4 = hashUint(salt * 668265263 + 457);

  const isChild = Boolean(input.isChild);
  const isIndoor = input.isIndoorOrRitualNoShoes;

  const ihramThreshold =
    input.zone === 'mataf_masa_ritual' || input.zone === 'hajj_ihram_ritual'
      ? 1.0
      : input.zone === 'nabawi_dominant'
        ? input.ihramRate ?? 0.035
        : input.zone === 'hajj_post_tahallul'
          ? input.ihramRate ?? 0.14
          : input.ihramRate ?? 0.3;

  const ihramRoll = (h0 % 1000) / 1000;
  const forceRitualIhram =
    input.zone === 'mataf_masa_ritual' ||
    input.zone === 'hajj_ihram_ritual' ||
    ihramRoll < ihramThreshold;

  // Facial hair for adult males (realistic beard diversity)
  let facialHair: MaleFacialHairStyle = 'none';
  if (!input.isFemale && !isChild) {
    const fh = h3 % 100;
    if (fh < 36) facialHair = 'full_beard';
    else if (fh < 66) facialHair = 'light_beard';
    else if (fh < 82) facialHair = 'mustache';
    else facialHair = 'none';
  }

  // -------------------- FEMALE VISITORS & PILGRIMS --------------------
  if (input.isFemale) {
    const styleRoll = h1 % 100;
    let femaleStyle: FemaleOutfitStyle;
    let culturalGroup: CulturalAttireResult['culturalGroup'];
    let garmentHex: number;
    let headgearHex: number;

    if (input.zone === 'hajj_ihram_ritual') {
      femaleStyle = 'female_ihram';
      culturalGroup = 'female_ihram';
      garmentHex = pick(FEMALE_IHRAM_TONES, h2);
      headgearHex = 0xfaf9f5;
    } else if (forceRitualIhram && input.zone !== 'nabawi_dominant') {
      // Women in Tawaf / Sa'i wear modest loose white/cream or black Abaya/Jilbab + Hijab
      if (styleRoll < 32) {
        femaleStyle = !isChild && h2 % 100 < 24 ? 'female_ihram_niqab' : 'female_ihram';
        culturalGroup = 'female_ihram';
        garmentHex = pick(FEMALE_IHRAM_TONES, h2);
        headgearHex = 0xfaf9f5;
      } else if (styleRoll < 78) {
        femaleStyle = !isChild && h2 % 100 < 34 ? 'abaya_niqab' : 'abaya_hijab';
        culturalGroup = 'female_abaya';
        garmentHex = pick(FEMALE_BLACK_ABAYA_TONES, h2);
        headgearHex = pick(FEMALE_DARK_HIJAB_TONES, h3);
      } else {
        femaleStyle = 'abaya_hijab';
        culturalGroup = 'female_jilbab';
        garmentHex = pick(FEMALE_JILBAB_COLOR_TONES, h2);
        headgearHex = pick(FEMALE_COLORED_HIJAB_TONES, h3);
      }
    } else {
      // Everyday / Nabawi / Outer Plazas: realistic mix of black Abayas (~55%), calm colored Jilbabs (~32%), Niqab (~13%)
      if (styleRoll < 55) {
        femaleStyle = 'abaya_hijab';
        culturalGroup = 'female_abaya';
        garmentHex = pick(FEMALE_BLACK_ABAYA_TONES, h2);
        headgearHex = h3 % 100 < 72 ? pick(FEMALE_DARK_HIJAB_TONES, h3) : pick(FEMALE_COLORED_HIJAB_TONES, h3);
      } else if (styleRoll < 68 && !isChild) {
        femaleStyle = 'abaya_niqab';
        culturalGroup = 'female_abaya';
        garmentHex = pick(FEMALE_BLACK_ABAYA_TONES, h2);
        headgearHex = pick(FEMALE_DARK_HIJAB_TONES, h3);
      } else {
        femaleStyle = 'abaya_hijab';
        culturalGroup = 'female_jilbab';
        garmentHex = pick(FEMALE_JILBAB_COLOR_TONES, h2);
        headgearHex = pick(FEMALE_COLORED_HIJAB_TONES, h3);
      }
    }

    // Strict No-Shoes indoors / rituals; everyday indoor visitors may wear light socks (no shoe soles)
    const wearingSocks = isIndoor && !forceRitualIhram && h4 % 100 < 38;
    const barefoot = isIndoor;
    const footwear: FootwearStyle = barefoot ? 'barefoot' : 'female_flat';
    const sockHex = pick(SOCK_TONES, h4);

    return {
      isIhram: forceRitualIhram,
      maleOutfit: 'thobe',
      maleHeadgear: 'none',
      femaleStyle,
      facialHair: 'none',
      footwear,
      barefoot,
      wearingSocks,
      shortSleeves: false,
      hasTaqiyah: false,
      usesGhutra: false,
      usesBatikTexture: false,
      hasKameezSkirt: false,
      hasSarongWrap: false,
      hasDjellabaHood: false,
      garmentHex,
      shirtOrJacketHex: garmentHex,
      pantsHex: garmentHex,
      sarongHex: garmentHex,
      headgearHex,
      taqiyahHex: headgearHex,
      shoeHex: 0x1c1d24,
      sockHex,
      culturalGroup,
      signature: `F|${culturalGroup}|${garmentHex.toString(16)}|${headgearHex.toString(16)}|${femaleStyle}`,
    };
  }

  // -------------------- MALE IN MANDATORY IHRAM --------------------
  if (forceRitualIhram) {
    const barefoot = isIndoor;
    return {
      isIhram: true,
      maleOutfit: 'ihram',
      maleHeadgear: 'none', // Strict: bare head in Ihram (never wear cap/shemagh/ghutra)
      femaleStyle: 'abaya_hijab',
      facialHair,
      footwear: barefoot ? 'barefoot' : 'sandal',
      barefoot,
      wearingSocks: false,
      shortSleeves: false,
      hasTaqiyah: false,
      usesGhutra: false,
      usesBatikTexture: false,
      hasKameezSkirt: false,
      hasSarongWrap: false,
      hasDjellabaHood: false,
      garmentHex: 0xfdfcf9,
      shirtOrJacketHex: 0xfdfcf9,
      pantsHex: 0xfdfcf9,
      sarongHex: 0xfdfcf9,
      headgearHex: 0xfdfcf9,
      taqiyahHex: 0xfdfcf9,
      shoeHex: 0x5c3a21,
      sockHex: 0xf8fafc,
      culturalGroup: 'ihram',
      signature: `M|ihram|fdfcf9|none`,
    };
  }

  // -------------------- MALE CULTURAL & EVERYDAY DIVERSITY --------------------
  const catRoll = h1 % 100;
  let maleOutfit: MaleOutfitStyle = 'thobe';
  let maleHeadgear: MaleHeadgearStyle = 'none';
  let culturalGroup: CulturalAttireResult['culturalGroup'] = 'gulf_thobe';
  let shortSleeves = false;
  let hasTaqiyah = false;
  let usesGhutra = false;
  let usesBatikTexture = false;
  let hasKameezSkirt = false;
  let hasSarongWrap = false;
  let hasDjellabaHood = false;
  let garmentHex = 0xf8fafc;
  let shirtOrJacketHex = 0xf8fafc;
  let pantsHex = 0x1e293b;
  let sarongHex = 0x5a6978;
  let headgearHex = 0xfefefe;
  const taqiyahHex = pick(TAQIYAH_TONES, h2);
  let shoeHex = pick(DRESS_SHOE_TONES, h4);

  if (catRoll < 22) {
    // 1. Gulf & Saudi: White/colored Thobe + Red Shemagh/White Ghutra + Black Agal, or Taqiyah
    culturalGroup = 'gulf_thobe';
    maleOutfit = 'thobe';
    garmentHex = pick(GULF_THOBE_TONES, h2);
    shirtOrJacketHex = garmentHex;
    if (!isChild) {
      const hg = h3 % 100;
      if (hg < 44) {
        maleHeadgear = 'shemagh';
        headgearHex = 0xfefefe;
      } else if (hg < 76) {
        maleHeadgear = 'ghutra';
        usesGhutra = true;
        headgearHex = 0xf8fafc;
      } else if (hg < 92) {
        maleHeadgear = 'taqiyah';
        hasTaqiyah = true;
      } else {
        maleHeadgear = 'none';
      }
    } else if (h3 % 100 < 35) {
      maleHeadgear = 'taqiyah';
      hasTaqiyah = true;
    }
    shoeHex = 0x3b2618;
  } else if (catRoll < 38) {
    // 2. Diverse Arab Galabiyas & Maghrebi Djellaba (NEVER Agal/Shemagh/Ghutra!)
    maleOutfit = 'thobe';
    if (catRoll >= 32) {
      culturalGroup = 'maghrebi_djellaba';
      hasDjellabaHood = true;
      garmentHex = pick(MAGHREBI_DJELLABA_TONES, h2);
    } else {
      culturalGroup = 'arab_galabiya';
      garmentHex = pick(ARAB_GALABIYA_TONES, h2);
    }
    shirtOrJacketHex = garmentHex;
    // Bare head or Taqiyah only (strictly NO Agal/Shemagh/Ghutra on non-Gulf galabiya)
    if (h3 % 100 < 48) {
      maleHeadgear = 'taqiyah';
      hasTaqiyah = true;
    } else {
      maleHeadgear = 'none';
    }
    shoeHex = 0x3b2618;
  } else if (catRoll < 59) {
    // 3. Modern & Formal Everyday Attire (shirts, modest tees/jeans, suits, tracksuits)
    culturalGroup = 'modern_western';
    const sub = h2 % 100;
    if (sub < 36) {
      maleOutfit = 'shirt_trousers';
      shirtOrJacketHex = pick(MODERN_SHIRT_TONES, h2);
      pantsHex = pick(MODERN_TROUSER_TONES, h3);
      shortSleeves = h4 % 100 < 42;
      shoeHex = pick(DRESS_SHOE_TONES, h4);
    } else if (sub < 66) {
      maleOutfit = 'tshirt_jeans';
      shirtOrJacketHex = pick(MODERN_TSHIRT_TONES, h2);
      pantsHex = pick(MODERN_JEANS_TONES, h3);
      shortSleeves = true;
      shoeHex = pick(SNEAKER_TONES, h4);
    } else if (sub < 83 && !isChild) {
      maleOutfit = 'formal_suit';
      shirtOrJacketHex = pick(SUIT_TONES, h2);
      pantsHex = shirtOrJacketHex;
      garmentHex = 0xf8fafc;
      shoeHex = pick(DRESS_SHOE_TONES, h4);
    } else {
      maleOutfit = 'tracksuit';
      shirtOrJacketHex = pick(TRACKSUIT_TONES, h2);
      pantsHex = shirtOrJacketHex;
      shortSleeves = h4 % 100 < 25;
      shoeHex = pick(SNEAKER_TONES, h4);
    }
    maleHeadgear = 'none';
  } else if (catRoll < 78) {
    // 4. South Asian (Indian / Pakistani / Bangladeshi): Shalwar Kameez + Taqiyah
    culturalGroup = 'south_asian';
    maleOutfit = 'shalwar_kameez';
    hasKameezSkirt = true;
    garmentHex = pick(SOUTH_ASIAN_KAMEEZ_TONES, h2);
    shirtOrJacketHex = garmentHex;
    pantsHex = h2 % 3 === 0 ? garmentHex : pick(SOUTH_ASIAN_SHALWAR_TONES, h3);
    if (h3 % 100 < 72) {
      maleHeadgear = 'taqiyah';
      hasTaqiyah = true;
    } else {
      maleHeadgear = 'none';
    }
    shoeHex = 0x3b2618;
  } else if (catRoll < 91) {
    // 5. Southeast Asian (Indonesian / Malaysian): Batik OR Baju Melayu + Sarong + Songkok
    culturalGroup = 'se_asian';
    if (h2 % 100 < 54) {
      maleOutfit = 'batik';
      usesBatikTexture = true;
      shirtOrJacketHex = pick(SE_ASIAN_BATIK_TINTS, h2);
      pantsHex = pick(MODERN_TROUSER_TONES, h3);
      shortSleeves = h4 % 100 < 62;
      maleHeadgear = h3 % 100 < 45 ? 'songkok' : 'none';
      shoeHex = pick(DRESS_SHOE_TONES, h4);
    } else {
      maleOutfit = 'baju_sarong';
      garmentHex = pick(SE_ASIAN_BAJU_TONES, h2);
      shirtOrJacketHex = garmentHex;
      sarongHex = pick(SE_ASIAN_SARONG_TINTS, h3);
      pantsHex = sarongHex;
      hasSarongWrap = true;
      maleHeadgear = h3 % 100 < 82 ? 'songkok' : 'taqiyah';
      hasTaqiyah = maleHeadgear === 'taqiyah';
      shoeHex = 0x2a211b;
    }
  } else {
    // 6. African & Turkish modest attire
    culturalGroup = 'african_turkish';
    if (h2 % 2 === 0) {
      // African flowing embroidered kaftan + Taqiyah
      maleOutfit = 'african_kaftan';
      hasKameezSkirt = true;
      garmentHex = pick(AFRICAN_KAFTAN_TONES, h2);
      shirtOrJacketHex = garmentHex;
      pantsHex = garmentHex;
      maleHeadgear = h3 % 100 < 68 ? 'taqiyah' : 'none';
      hasTaqiyah = maleHeadgear === 'taqiyah';
      shoeHex = 0x3b2618;
    } else {
      // Turkish modest collared shirt/jacket + trousers
      maleOutfit = 'turkish_modern';
      shirtOrJacketHex = pick(TURKISH_MODERN_SHIRT_TONES, h2);
      pantsHex = pick(MODERN_TROUSER_TONES, h3);
      shortSleeves = false;
      maleHeadgear = h3 % 100 < 18 ? 'taqiyah' : 'none';
      hasTaqiyah = maleHeadgear === 'taqiyah';
      shoeHex = pick(DRESS_SHOE_TONES, h4);
    }
  }

  // Strict No-Shoes inside mosques, on prayer carpets, or during rituals
  const wearingSocks =
    isIndoor &&
    (maleOutfit === 'shirt_trousers' ||
      maleOutfit === 'tshirt_jeans' ||
      maleOutfit === 'formal_suit' ||
      maleOutfit === 'tracksuit' ||
      maleOutfit === 'turkish_modern' ||
      maleOutfit === 'batik') &&
    h4 % 100 < 48;

  const barefoot = isIndoor;
  const footwear: FootwearStyle = barefoot
    ? 'barefoot'
    : maleOutfit === 'tshirt_jeans' || maleOutfit === 'tracksuit'
      ? 'sneaker'
      : maleOutfit === 'shirt_trousers' ||
          maleOutfit === 'formal_suit' ||
          maleOutfit === 'batik' ||
          maleOutfit === 'turkish_modern'
        ? 'dress_shoe'
        : 'sandal';

  const sockHex = pick(SOCK_TONES, h4);
  const signature = `M|${culturalGroup}|${maleOutfit}|${garmentHex.toString(16)}|${shirtOrJacketHex.toString(16)}|${maleHeadgear}`;

  return {
    isIhram: false,
    maleOutfit,
    maleHeadgear,
    femaleStyle: 'abaya_hijab',
    facialHair,
    footwear,
    barefoot,
    wearingSocks,
    shortSleeves,
    hasTaqiyah,
    usesGhutra,
    usesBatikTexture,
    hasKameezSkirt,
    hasSarongWrap,
    hasDjellabaHood,
    garmentHex,
    shirtOrJacketHex,
    pantsHex,
    sarongHex,
    headgearHex,
    taqiyahHex,
    shoeHex,
    sockHex,
    culturalGroup,
    signature,
  };
}

/**
 * Resolves culturally diverse, Sharia-compliant attire for any pilgrim or visitor,
 * preventing identical neighbor cloning when `prevSignature` is provided.
 */
export function resolveCulturalVisitorAttire(input: CulturalAttireInput): CulturalAttireResult {
  const base = pickCulturalSingle(input.seed, input);
  if (!input.prevSignature || base.signature !== input.prevSignature) {
    return base;
  }
  for (let attempt = 1; attempt <= 4; attempt++) {
    const candidate = pickCulturalSingle(input.seed + attempt * 1973, input);
    if (candidate.signature !== input.prevSignature) {
      return candidate;
    }
  }
  return base;
}

/**
 * Enforces the Strict No-Shoes rule inside mosques, on outdoor prayer carpets,
 * and during all rituals (Tawaf, Sa'i, Salah).
 */
export function resolveStrictLocationFootwear(
  isStrictNoShoesZone: boolean,
  preferredOutdoorFootwear: FootwearStyle = 'sandal'
): { barefoot: boolean; footwear: FootwearStyle } {
  if (isStrictNoShoesZone) {
    return { barefoot: true, footwear: 'barefoot' };
  }
  return {
    barefoot: preferredOutdoorFootwear === 'barefoot',
    footwear: preferredOutdoorFootwear,
  };
}
