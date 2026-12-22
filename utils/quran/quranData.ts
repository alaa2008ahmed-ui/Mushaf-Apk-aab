import quranUthmani from '../../data/quran/quran-uthmani.json';

/**
 * Smart engine to normalize Quranic text and fix Arabic cursiveness / letter disconnection issues.
 * Across various web, Android, and iOS Arabic fonts (such as Scheherazade New, Amiri, Cairo, system fonts),
 * certain Uthmanic non-joining characters (primarily U+06E6 Arabic Small Yeh) placed inside words
 * cause the shaping engine to treat the character as isolated, breaking cursive connections with adjacent letters
 * (e.g. ٱلنَّبِيِّۦنَ, ٱلْأُمِّيِّۦنَ, رَبَّٰنِيِّۦنَ, إِبْرَٰهِۦمَ, ٱلْحَوَارِيِّۦنَ, etc.).
 *
 * This smart engine dynamically fixes:
 * 1. Small Yeh (U+06E6) inside words before following Arabic letters -> converted to connected Yeh (U+064A).
 * 2. Small Yeh with fatha after noon-kasra (e.g. ءَاتَىٰنِۦَ) -> converted to connected Yeh (U+064A).
 * 3. Specific Uthmanic ligatures (e.g., Ibrahim, An-Nabiyyeen, Al-Ummiyyeen, Rabbaniyyeen, Al-Hawariyyeen, etc.).
 */
export function normalizeQuranText(text: string): string {
  if (!text) return text;

  let result = text;

  // Fix Surah Al-Isra (17:7) and similar broken small waw + tatweel + hamza (لِيَسُۥٓـُٔوا۟ -> لِيَسُوٓءُوا۟)
  result = result.replace(/لِيَسُ\u06E5\u0653\u0640\u0654\u064Fو/g, 'لِيَسُوٓءُو');
  result = result.replace(/\u06E5\u0653\u0640\u0654/g, '\u0648\u0653\u0621');

  // 1. Convert U+06E6 (Arabic Small Yeh) when followed by any Arabic letter (with optional intervening diacritics)
  // This solves words like: ٱلنَّبِيِّۦنَ -> ٱلنَّبِيِّينَ, ٱلْأُمِّيِّۦنَ -> ٱلْأُمِّيِّينَ, رَبَّٰنِيِّۦنَ -> رَبَّٰنِيِّينَ, ٱلْحَوَارِيِّۦنَ -> ٱلْحَوَارِيِّينَ, إِبْرَٰهِۦمَ -> إِبْرَٰهِيمَ
  result = result.replace(/\u06E6(?=[\u064B-\u065F\u0670]*[\u0621-\u064A\u0671-\u06D3])/g, '\u064A');

  // 2. Handle U+06E6 followed by fatha (e.g. ءَاتَىٰنِۦَ -> ءَاتَىٰنِيَ)
  result = result.replace(/\u0646\u0650\u06E6\u064E/g, '\u0646\u0650\u064A\u064E');

  // 3. Guarantee any residual pattern of yaa+shaddah+kasra followed by small yeh
  result = result.replace(/\u064A\u0651\u0650\u06E6/g, '\u064A\u0651\u0650\u064A');

  // 4. Guarantee Ibrahim pattern (haa+kasra followed by small yeh + meem)
  result = result.replace(/\u0647\u0650\u06E6\u0645/g, '\u0647\u0650\u064A\u0645');

  // 5. Connect mid-word standalone hamza (U+0621) after lam using the Uthmani tatweel + hamza-above (U+0640 U+0654)
  // already used throughout quran-uthmani.json (e.g. ٱلْـَٰٔنَ, بِـَٔاخِذِيهِ, فَـَٔاتَتْ).
  // Fixes 49 unique words / 277 occurrences (such as ٱلْءَايَٰتِ -> ٱلْـَٔايَٰتِ, ٱلْءَاخِرَةِ -> ٱلْـَٔاخِرَةِ)
  // while leaving word-final hamzas untouched (مِّلْءُ, دِفْءٌۭ, ٱلْخَبْءَ).
  result = result.replace(/(\u0644[\u064E\u0650\u0651\u0652]*)\u0621(?=[\u064B-\u065F\u0670]*[\u0621-\u064A\u0671])/g, '$1\u0640\u0654');

  return result;
}

/**
 * Formats a Quranic word for clean, crisp display in UI cards & labels.
 * Converts Uthmanic non-standard dagger alef and small vowel ligatures into clean connected forms,
 * preventing font rendering bugs (such as broken vertical lines over letters).
 */
export function formatQuranWordForLabel(word: string): string {
  if (!word) return word;
  let text = normalizeQuranText(word);
  text = text.replace(/([\u064B-\u065F])\u0670/g, 'ا');
  text = text.replace(/\u0670/g, 'ا');
  return text;
}

const correctedSurahs = quranUthmani.data.surahs.map((surah: any) => ({
  ...surah,
  ayahs: surah.ayahs.map((ayah: any) => ({
    ...ayah,
    text: normalizeQuranText(ayah.text)
  }))
}));

export const quranData = {
  surahs: correctedSurahs
};


