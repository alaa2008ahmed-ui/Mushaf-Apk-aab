/**
 * Voice Command Parser Utility for Quran App
 * Handles Arabic and English normalization, number conversion,
 * full-app page navigation, Quran navigation, and command extraction.
 */

export const ARABIC_NUMBERS_MAP: Record<string, number> = {
    'واحد': 1, 'واحده': 1, 'اول': 1, 'الاول': 1, 'اولى': 1,
    'اثنان': 2, 'اثنين': 2, 'ثاني': 2, 'الثاني': 2,
    'ثلاثه': 3, 'ثلاث': 3, 'ثالث': 3, 'الثالث': 3,
    'اربعة': 4, 'اربع': 4, 'رابع': 4, 'الرابع': 4, 'اربعه': 4,
    'خمسه': 5, 'خمس': 5, 'خامس': 5, 'الخامس': 5,
    'سته': 6, 'ست': 6, 'سادس': 6, 'السادس': 6,
    'سبعه': 7, 'سبع': 7, 'سابع': 7, 'السابع': 7,
    'ثمانيه': 8, 'ثمان': 8, 'ثامن': 8, 'الثامن': 8,
    'تسعه': 9, 'تسع': 9, 'تاسع': 9, 'التاسع': 9,
    'عشره': 10, 'عشر': 10, 'عاشر': 10, 'العاشر': 10,
    'احد عشر': 11, 'اثنا عشر': 12, 'ثلاثه عشر': 13, 'اربعة عشر': 14, 'اربعه عشر': 14, 'خمسه عشر': 15,
    'سته عشر': 16, 'سبعه عشر': 17, 'ثمانيه عشر': 18, 'تسعه عشر': 19,
    'عشرون': 20, 'عشرين': 20,
    'ثلاثون': 30, 'ثلاثين': 30,
    'اربعون': 40, 'اربعين': 40,
    'خمسون': 50, 'خمسين': 50,
    'ستون': 60, 'ستين': 60,
    'سبعون': 70, 'سبعين': 70,
    'ثمانون': 80, 'ثمانين': 80,
    'تسعون': 90, 'تسعين': 90,
    'مائه': 100, 'مئه': 100, 'ميه': 100,
    'مائتان': 200, 'مئتان': 200, 'ميتين': 200,
    'ثلاثمائه': 300, 'اربعمائه': 400, 'خمسمائه': 500,
    'ستمائه': 600, 'سبعمائه': 700, 'ثمانمائه': 800, 'تسعمائه': 900,
    'الف': 1000,
    'نصف': 0.5, 'نص': 0.5
};

export const ENGLISH_NUMBERS_MAP: Record<string, number> = {
    'zero': 0,
    'one': 1, 'first': 1, '1st': 1,
    'two': 2, 'second': 2, '2nd': 2,
    'three': 3, 'third': 3, '3rd': 3,
    'four': 4, 'fourth': 4, '4th': 4,
    'five': 5, 'fifth': 5, '5th': 5,
    'six': 6, 'sixth': 6, '6th': 6,
    'seven': 7, 'seventh': 7, '7th': 7,
    'eight': 8, 'eighth': 8, '8th': 8,
    'nine': 9, 'ninth': 9, '9th': 9,
    'ten': 10, 'tenth': 10, '10th': 10,
    'eleven': 11, 'twelve': 12, 'thirteen': 13, 'fourteen': 14, 'fifteen': 15,
    'sixteen': 16, 'seventeen': 17, 'eighteen': 18, 'nineteen': 19,
    'twenty': 20, 'thirty': 30, 'forty': 40, 'fifty': 50,
    'sixty': 60, 'seventy': 70, 'eighty': 80, 'ninety': 90,
    'hundred': 100, 'thousand': 1000,
    'half': 0.5
};

/**
 * Normalizes Arabic & English text for resilient matching
 */
export const normalizeArabic = (text: string): string => {
    if (!text) return '';
    return text
        .trim()
        .replace(/[\u064B-\u0652]/g, '') // Remove Tashkeel
        .replace(/[أإآ]/g, 'ا')
        .replace(/[ة]/g, 'ه')
        .replace(/[ى]/g, 'ي')
        .replace(/[ؤ]/g, 'و')
        .replace(/[ئ]/g, 'ي')
        .replace(/['’`\-_.,!?؟،;:()[\]{}"]/g, ' ') // Strip punctuation cleanly
        .replace(/\bال/g, '') // Remove 'Al-' prefix in Arabic
        .replace(/\s+/g, ' ')
        .toLowerCase()
        .trim();
};

const normalizeEnglishSurahName = (name: string): string => {
    return name
        .toLowerCase()
        .replace(/['’`\-_]/g, ' ')
        .replace(/^(al|an|ar|as|at|az|ash|adh)\s+/i, '')
        .replace(/\s+/g, ' ')
        .trim();
};

const escapeRegex = (str: string): string => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Converts English word-based numbers to digits
 */
export const englishWordsToNumber = (text: string): number | null => {
    if (!text) return null;
    const digitsMatch = text.match(/(\d+[.,]\d+|\d+)/);
    if (digitsMatch) {
        return parseFloat(digitsMatch[0].replace(',', '.'));
    }

    const words = text
        .toLowerCase()
        .replace(/[-,]/g, ' ')
        .split(/\s+/)
        .filter(Boolean);

    let total = 0;
    let current = 0;
    let matched = false;
    let hasHalf = false;

    for (const w of words) {
        if (w === 'and' || w === 'point') continue;
        if (w === 'half') {
            hasHalf = true;
            matched = true;
            continue;
        }
        const val = ENGLISH_NUMBERS_MAP[w];
        if (val !== undefined) {
            matched = true;
            if (val === 100) {
                current = (current === 0 ? 1 : current) * 100;
            } else if (val === 1000) {
                total += (current === 0 ? 1 : current) * 1000;
                current = 0;
            } else {
                current += val;
            }
        }
    }

    if (!matched) return null;
    total += current;
    if (hasHalf) total += 0.5;
    return total > 0 ? total : (hasHalf ? 0.5 : null);
};

/**
 * Converts Arabic or English word-based numbers to digits (supports decimals)
 */
export const arabicWordsToNumber = (text: string): number | null => {
    if (!text) return null;

    // Check if it's already digits (including Arabic-Indic digits)
    const normalizedDigits = text.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
    const digitsMatch = normalizedDigits.match(/(\d+[.,]\d+|\d+)/);
    if (digitsMatch) {
        const val = digitsMatch[0].replace(',', '.');
        return parseFloat(val);
    }

    // Try English words first when Latin letters are present
    if (/[a-zA-Z]/.test(text)) {
        const enNum = englishWordsToNumber(text);
        if (enNum !== null) return enNum;
    }

    const words = text.split(/[\sو]+/); // Split by space or 'و'
    let total = 0;
    let current = 0;
    let hasHalf = false;

    for (const word of words) {
        const normWord = normalizeArabic(word);
        if (normWord === 'نصف' || normWord === 'نص') {
            hasHalf = true;
            continue;
        }
        if (ARABIC_NUMBERS_MAP[normWord] !== undefined) {
            const val = ARABIC_NUMBERS_MAP[normWord];
            if (val >= 100) {
                if (current === 0) current = 1;
                total += current * val;
                current = 0;
            } else {
                current += val;
            }
        }
    }
    total += current;
    if (hasHalf) total += 0.5;

    return total > 0 ? total : (hasHalf ? 0.5 : null);
};

const stripCommandPrefix = (normalized: string): string => {
    return normalized
        .replace(/^(?:please\s+)?(?:open|go\s+to|navigate\s+to|take\s+me\s+to|switch\s+to|show\s+me|show|view|launch|enter)\s+/i, '')
        .replace(/^(?:افتح|فتح|اذهب\s+الي|انتقل\s+الي|روح\s+ل|روح|اعرض|عرض|وريني|شغل|صفحه)\s+/i, '')
        .replace(/^the\s+/i, '')
        .trim();
};

export interface ParsedCommand {
    action: string;
    params?: Record<string, any>;
    originalText: string;
}

// Theme names mapping (Arabic & English)
const THEME_NAME_MAP: Record<string, string> = {
    // Arabic
    'الافتراضي': 'gold',
    'افتراضي': 'gold',
    'اخضر': 'green',
    'زمردي': 'green',
    'نبيتي': 'maroon',
    'عنابي': 'maroon',
    'ازرق': 'night_sky',
    'سماوي': 'night_sky',
    'اسود': 'black',
    'ليلي': 'deep_black',
    'داكن': 'deep_black',
    'ذهبي': 'gold',
    // English
    'default': 'gold',
    'gold': 'gold',
    'golden': 'gold',
    'green': 'green',
    'emerald': 'green',
    'maroon': 'maroon',
    'burgundy': 'maroon',
    'blue': 'night_sky',
    'sky': 'night_sky',
    'night sky': 'night_sky',
    'black': 'black',
    'dark': 'deep_black',
    'night': 'deep_black',
    'deep black': 'deep_black',
};

// Complete Bilingual Navigation & Control Map covering ALL routes in AppRouter.tsx
const RELATIVE_COMMAND_MAP: Record<string, string> = {
    // --- Home ---
    'الرئيسية': 'go_home',
    'الرئيسيه': 'go_home',
    'الصفحة الرئيسية': 'go_home',
    'الصفحه الرئيسيه': 'go_home',
    'home': 'go_home',
    'main menu': 'go_home',
    'main screen': 'go_home',
    'go home': 'go_home',
    'home page': 'go_home',
    'home screen': 'go_home',

    // --- Quran Reader (Portrait & Landscape) ---
    'مصحف': 'open_quran',
    'المصحف': 'open_quran',
    'المصحف الشريف': 'open_quran',
    'صفحة القراءة': 'open_quran',
    'صفحه القراءه': 'open_quran',
    'القرآن الكريم': 'open_quran',
    'القران الكريم': 'open_quran',
    'القران': 'open_quran',
    'قران': 'open_quran',
    'quran': 'open_quran',
    'koran': 'open_quran',
    'noble quran': 'open_quran',
    'holy quran': 'open_quran',
    'mushaf': 'open_quran',
    'reading page': 'open_quran',
    'read quran': 'open_quran',
    'quran reader': 'open_quran',
    'المصحف الافقي': 'open_quran_landscape',
    'قران افقي': 'open_quran_landscape',
    'قراءة افقية': 'open_quran_landscape',
    'quran landscape': 'open_quran_landscape',
    'landscape quran': 'open_quran_landscape',
    'horizontal quran': 'open_quran_landscape',

    // --- Prayer Times ---
    'مواقيت الصلاة': 'open_prayer',
    'مواقيت الصلاه': 'open_prayer',
    'اوقات الصلاة': 'open_prayer',
    'اوقات الصلاه': 'open_prayer',
    'الصلاة': 'open_prayer',
    'الصلاه': 'open_prayer',
    'prayer times': 'open_prayer',
    'prayer time': 'open_prayer',
    'prayers': 'open_prayer',
    'salah times': 'open_prayer',
    'salat times': 'open_prayer',
    'namaz times': 'open_prayer',

    // --- Monthly Prayer Times ---
    'مواقيت الشهر': 'open_monthly_prayer_times',
    'مواقيت الصلاة الشهرية': 'open_monthly_prayer_times',
    'المواقيت الشهرية': 'open_monthly_prayer_times',
    'امساكية الشهر': 'open_monthly_prayer_times',
    'امساكيه': 'open_monthly_prayer_times',
    'الجدول الشهري': 'open_monthly_prayer_times',
    'جدول الصلاة الشهري': 'open_monthly_prayer_times',
    'monthly prayer times': 'open_monthly_prayer_times',
    'monthly prayers': 'open_monthly_prayer_times',
    'monthly prayer schedule': 'open_monthly_prayer_times',
    'prayer calendar': 'open_monthly_prayer_times',
    'imsakiyah': 'open_monthly_prayer_times',

    // --- Prayer Calculation Settings ---
    'اعدادات حساب المواقيت': 'open_prayer_calc_settings',
    'اعدادات حساب الصلاة': 'open_prayer_calc_settings',
    'حساب المواقيت': 'open_prayer_calc_settings',
    'طريقة حساب الصلاة': 'open_prayer_calc_settings',
    'طريقه الحساب': 'open_prayer_calc_settings',
    'اعدادات المواقيت': 'open_prayer_calc_settings',
    'prayer calculation settings': 'open_prayer_calc_settings',
    'prayer calculation': 'open_prayer_calc_settings',
    'calculation settings': 'open_prayer_calc_settings',
    'prayer settings': 'open_prayer_calc_settings',
    'calculation method': 'open_prayer_calc_settings',

    // --- Qibla ---
    'القبلة': 'open_qibla',
    'القبله': 'open_qibla',
    'بوصلة القبلة': 'open_qibla',
    'بوصله القبله': 'open_qibla',
    'البوصلة': 'open_qibla',
    'اتجاه القبلة': 'open_qibla',
    'qibla': 'open_qibla',
    'qiblah': 'open_qibla',
    'qibla compass': 'open_qibla',
    'qibla direction': 'open_qibla',
    'compass': 'open_qibla',

    // --- Tasbeeh ---
    'السبحة': 'open_tasbeeh',
    'السبحه': 'open_tasbeeh',
    'سبحة': 'open_tasbeeh',
    'المسبحة': 'open_tasbeeh',
    'المسبحه': 'open_tasbeeh',
    'التسبيح': 'open_tasbeeh',
    'تسبيح': 'open_tasbeeh',
    'tasbeeh': 'open_tasbeeh',
    'tasbih': 'open_tasbeeh',
    'misbaha': 'open_tasbeeh',
    'sebha': 'open_tasbeeh',
    'rosary': 'open_tasbeeh',
    'electronic rosary': 'open_tasbeeh',
    'dhikr counter': 'open_tasbeeh',

    // --- Morning & Evening Athkar ---
    'الأذكار': 'open_athkar',
    'الاذكار': 'open_athkar',
    'اذكار': 'open_athkar',
    'اذكار الصباح والمساء': 'open_athkar',
    'اذكار الصباح': 'open_athkar',
    'اذكار المساء': 'open_athkar',
    'athkar': 'open_athkar',
    'adhkar': 'open_athkar',
    'azkar': 'open_athkar',
    'daily adhkar': 'open_athkar',
    'morning adhkar': 'open_athkar',
    'evening adhkar': 'open_athkar',
    'morning and evening adhkar': 'open_athkar',
    'morning and evening remembrance': 'open_athkar',
    'remembrance': 'open_athkar',

    // --- Salah Adhkar ---
    'اذكار الصلاة': 'open_salah_adhkar',
    'اذكار الصلاه': 'open_salah_adhkar',
    'اذكار بعد الصلاة': 'open_salah_adhkar',
    'اذكار بعد الصلاه': 'open_salah_adhkar',
    'salah adhkar': 'open_salah_adhkar',
    'prayer adhkar': 'open_salah_adhkar',
    'prayer athkar': 'open_salah_adhkar',
    'post prayer adhkar': 'open_salah_adhkar',
    'after prayer adhkar': 'open_salah_adhkar',
    'after prayer remembrance': 'open_salah_adhkar',

    // --- Hisn Al-Muslim ---
    'حصن المسلم': 'open_hisn_muslim',
    'حسن المسلم': 'open_hisn_muslim',
    'hisn almuslim': 'open_hisn_muslim',
    'hisn al muslim': 'open_hisn_muslim',
    'hisn muslim': 'open_hisn_muslim',
    'fortress of the muslim': 'open_hisn_muslim',
    'fortress of muslim': 'open_hisn_muslim',

    // --- Hijri Calendar ---
    'التقويم': 'open_calendar',
    'التقويم الهجري': 'open_calendar',
    'التقويم الاسلامي': 'open_calendar',
    'التاريخ الهجري': 'open_calendar',
    'calendar': 'open_calendar',
    'hijri calendar': 'open_calendar',
    'islamic calendar': 'open_calendar',
    'hijri date': 'open_calendar',

    // --- Listen to Quran ---
    'الاستماع للقران': 'open_listen',
    'الاستماع للقرآن': 'open_listen',
    'استماع للقران': 'open_listen',
    'القراء': 'open_listen',
    'المقرئين': 'open_listen',
    'تلاوات': 'open_listen',
    'listen': 'open_listen',
    'listen to quran': 'open_listen',
    'audio quran': 'open_listen',
    'quran audio': 'open_listen',
    'reciters': 'open_listen',
    'recitations': 'open_listen',

    // --- Adia / Supplications ---
    'الادعية': 'open_adia',
    'الادعيه': 'open_adia',
    'ادعيه': 'open_adia',
    'الدعاء': 'open_adia',
    'دعاء': 'open_adia',
    'supplications': 'open_adia',
    'supplication': 'open_adia',
    'duas': 'open_adia',
    'dua': 'open_adia',
    'adia': 'open_adia',
    'duaa': 'open_adia',

    // --- Hajj & Umrah ---
    'الحج والعمرة': 'open_hajj_umrah',
    'الحج والعمره': 'open_hajj_umrah',
    'الحج': 'open_hajj_umrah',
    'العمرة': 'open_hajj_umrah',
    'العمره': 'open_hajj_umrah',
    'مناسك الحج': 'open_hajj_umrah',
    'hajj and umrah': 'open_hajj_umrah',
    'hajj umrah': 'open_hajj_umrah',
    'hajj': 'open_hajj_umrah',
    'umrah': 'open_hajj_umrah',
    'pilgrimage': 'open_hajj_umrah',

    // --- Asmaul Husna ---
    'اسماء الله الحسنى': 'open_asmaul_husna',
    'أسماء الله الحسنى': 'open_asmaul_husna',
    'اسماء الله': 'open_asmaul_husna',
    'names of allah': 'open_asmaul_husna',
    '99 names of allah': 'open_asmaul_husna',
    'ninety nine names of allah': 'open_asmaul_husna',
    'asmaul husna': 'open_asmaul_husna',
    'asma allah': 'open_asmaul_husna',
    'divine names': 'open_asmaul_husna',

    // --- Islamic Sites ---
    'مواقع اسلامية': 'open_islamic_sites',
    'مواقع إسلامية': 'open_islamic_sites',
    'المواقع الاسلامية': 'open_islamic_sites',
    'المواقع الإسلامية': 'open_islamic_sites',
    'مواقع دينية': 'open_islamic_sites',
    'islamic sites': 'open_islamic_sites',
    'islamic websites': 'open_islamic_sites',
    'islamic links': 'open_islamic_sites',
    'islamic resources': 'open_islamic_sites',

    // --- Daily Wird ---
    'الورد اليومي': 'open_daily_wird',
    'ورد يومي': 'open_daily_wird',
    'وردي': 'open_daily_wird',
    'ختمة القران': 'open_daily_wird',
    'ختمه القران': 'open_daily_wird',
    'daily wird': 'open_daily_wird',
    'wird': 'open_daily_wird',
    'my wird': 'open_daily_wird',
    'daily reading': 'open_daily_wird',
    'daily portion': 'open_daily_wird',
    'khatmah': 'open_daily_wird',

    // --- Memorization ---
    'التحفيظ': 'open_memorization',
    'تحفيظ': 'open_memorization',
    'تحفيظ القران': 'open_memorization',
    'حفظ القران': 'open_memorization',
    'الحفظ': 'open_memorization',
    'memorization': 'open_memorization',
    'memorize': 'open_memorization',
    'memorize quran': 'open_memorization',
    'quran memorization': 'open_memorization',
    'hifz': 'open_memorization',
    'tahfeez': 'open_memorization',

    // --- Al-Nawawi 40 Hadith ---
    'الاربعون النووية': 'open_nawawi',
    'الاربعون النوويه': 'open_nawawi',
    'الاربعين النووية': 'open_nawawi',
    'الاربعين النوويه': 'open_nawawi',
    'الاربعون': 'open_nawawi',
    'احاديث النووي': 'open_nawawi',
    'الحديث': 'open_nawawi',
    'nawawi': 'open_nawawi',
    'an nawawi': 'open_nawawi',
    'an nawawi 40': 'open_nawawi',
    'forty hadith': 'open_nawawi',
    '40 hadith': 'open_nawawi',
    'hadith': 'open_nawawi',
    'hadiths': 'open_nawawi',

    // --- Calculators ---
    'الحاسبة الشرعية': 'open_calculators',
    'الحاسبه الشرعيه': 'open_calculators',
    'الحاسبة': 'open_calculators',
    'الحاسبه': 'open_calculators',
    'حاسبة الزكاة': 'open_calculators',
    'حاسبه الزكاه': 'open_calculators',
    'حاسبة المواريث': 'open_calculators',
    'حاسبة الكفارات': 'open_calculators',
    'الزكاة': 'open_calculators',
    'المواريث': 'open_calculators',
    'calculators': 'open_calculators',
    'calculator': 'open_calculators',
    'islamic calculators': 'open_calculators',
    'islamic calculator': 'open_calculators',
    'zakat calculator': 'open_calculators',
    'inheritance calculator': 'open_calculators',
    'zakat': 'open_calculators',

    // --- Habit Tracker ---
    'مربي العبادات': 'open_habit_tracker',
    'متابع العبادات': 'open_habit_tracker',
    'العبادات اليومية': 'open_habit_tracker',
    'العبادات اليوميه': 'open_habit_tracker',
    'جدول العبادات': 'open_habit_tracker',
    'تتبع العبادات': 'open_habit_tracker',
    'العادات': 'open_habit_tracker',
    'habit tracker': 'open_habit_tracker',
    'habits': 'open_habit_tracker',
    'daily habits': 'open_habit_tracker',
    'worship tracker': 'open_habit_tracker',
    'tracker': 'open_habit_tracker',

    // --- Ruqyah Shariah (others) ---
    'الرقية الشرعية': 'open_ruqyah',
    'الرقيه الشرعيه': 'open_ruqyah',
    'الرقية': 'open_ruqyah',
    'الرقيه': 'open_ruqyah',
    'رقيه': 'open_ruqyah',
    'رقية شرعية': 'open_ruqyah',
    'ruqyah': 'open_ruqyah',
    'ruqyah shariah': 'open_ruqyah',
    'ruqya': 'open_ruqyah',
    'roqya': 'open_ruqyah',
    'sharia ruqyah': 'open_ruqyah',
    'islamic healing': 'open_ruqyah',

    // --- Prophetic Seerah ---
    'السيرة النبوية': 'open_seerah',
    'السيره النبويه': 'open_seerah',
    'السيرة': 'open_seerah',
    'السيره': 'open_seerah',
    'سيرة النبي': 'open_seerah',
    'قصة النبي': 'open_seerah',
    'prophetic seerah': 'open_seerah',
    'seerah': 'open_seerah',
    'sirah': 'open_seerah',
    'sira': 'open_seerah',
    'biography of the prophet': 'open_seerah',
    'prophet biography': 'open_seerah',
    'life of the prophet': 'open_seerah',

    // --- Ten Promised Paradise ---
    'العشرة المبشرون': 'open_ten_promised',
    'العشره المبشرون': 'open_ten_promised',
    'العشرة المبشرون بالجنة': 'open_ten_promised',
    'العشره المبشرون بالجنه': 'open_ten_promised',
    'المبشرون بالجنة': 'open_ten_promised',
    'المبشرون بالجنه': 'open_ten_promised',
    'العشرة': 'open_ten_promised',
    'ten promised paradise': 'open_ten_promised',
    'ten promised': 'open_ten_promised',
    'ten promised jannah': 'open_ten_promised',
    'the ten promised paradise': 'open_ten_promised',
    'promised paradise': 'open_ten_promised',

    // --- Divine Miracles ---
    'المعجزات الإلهية': 'open_divine_miracles',
    'المعجزات الالهيه': 'open_divine_miracles',
    'المعجزات': 'open_divine_miracles',
    'معجزات': 'open_divine_miracles',
    'معجزات القران': 'open_divine_miracles',
    'ايات الله في الكون': 'open_divine_miracles',
    'divine miracles': 'open_divine_miracles',
    'miracles': 'open_divine_miracles',
    'miracles of quran': 'open_divine_miracles',
    'quran miracles': 'open_divine_miracles',
    'scientific miracles': 'open_divine_miracles',

    // --- Voice Control ---
    'التحكم الصوتي': 'open_voice_control',
    'التحكم الصوتى': 'open_voice_control',
    'voice control': 'open_voice_control',
    'voice settings': 'open_voice_control',
    'voice commands': 'open_voice_control',

    // --- Disable Voice Control ---
    'ايقاف التحكم الصوتي': 'disable_voice_control',
    'تعطيل التحكم الصوتي': 'disable_voice_control',
    'اغلاق التحكم الصوتي': 'disable_voice_control',
    'وقف التحكم الصوتي': 'disable_voice_control',
    'disable voice control': 'disable_voice_control',
    'stop voice control': 'disable_voice_control',
    'turn off voice control': 'disable_voice_control',
    'stop listening': 'disable_voice_control',
    'mute mic': 'disable_voice_control',
    'mute microphone': 'disable_voice_control',

    // --- Settings ---
    'الإعدادات': 'open_settings',
    'الاعدادات': 'open_settings',
    'اعدادات': 'open_settings',
    'settings': 'open_settings',
    'preferences': 'open_settings',
    'options': 'open_settings',

    // --- Search ---
    'البحث': 'open_search',
    'بحث': 'open_search',
    'البحث الشامل': 'open_search',
    'search': 'open_search',
    'global search': 'open_search',
    'open search': 'open_search',
    'find': 'open_search',

    // --- More ---
    'المزيد': 'open_more',
    'more': 'open_more',

    // --- System Navigation ---
    'رجوع': 'go_back',
    'عودة': 'go_back',
    'عوده': 'go_back',
    'للخلف': 'go_back',
    'back': 'go_back',
    'go back': 'go_back',
    'return': 'go_back',
    'خروج': 'exit_app',
    'اغلاق التطبيق': 'exit_app',
    'exit': 'exit_app',
    'quit': 'exit_app',
    'close app': 'exit_app',
    'exit app': 'exit_app',
    'الغاء': 'cancel',
    'إلغاء': 'cancel',
    'cancel': 'cancel',

    // --- Reading & Appearance Controls ---
    'تكبير': 'increase_font',
    'تكبير الخط': 'increase_font',
    'زيادة الخط': 'increase_font',
    'zoom in': 'increase_font',
    'larger font': 'increase_font',
    'bigger font': 'increase_font',
    'increase font': 'increase_font',
    'bigger text': 'increase_font',
    'larger text': 'increase_font',
    'تصغير': 'decrease_font',
    'تصغير الخط': 'decrease_font',
    'تقليل الخط': 'decrease_font',
    'zoom out': 'decrease_font',
    'smaller font': 'decrease_font',
    'decrease font': 'decrease_font',
    'smaller text': 'decrease_font',
    'تغيير لون الخلفية': 'change_theme',
    'لون الخلفيه': 'change_theme',
    'change theme': 'change_theme',
    'change background': 'change_theme',
    'background color': 'change_theme',

    // --- Audio Playback ---
    'تشغيل الصوت': 'play_audio',
    'تشغيل': 'play_audio',
    'play audio': 'play_audio',
    'play': 'play_audio',
    'start audio': 'play_audio',
    'recite': 'play_audio',
    'play recitation': 'play_audio',
    'إيقاف الصوت': 'stop_audio',
    'ايقاف الصوت': 'stop_audio',
    'إيقاف': 'stop_audio',
    'ايقاف': 'stop_audio',
    'stop audio': 'stop_audio',
    'stop': 'stop_audio',
    'pause audio': 'stop_audio',
    'stop recitation': 'stop_audio',
    'pause recitation': 'stop_audio',

    // --- Page Turning ---
    'التالي': 'next_page',
    'الصفحة التالية': 'next_page',
    'next': 'next_page',
    'next page': 'next_page',
    'السابق': 'prev_page',
    'الصفحة السابقة': 'prev_page',
    'previous': 'prev_page',
    'prev': 'prev_page',
    'previous page': 'prev_page',
    'last page': 'prev_page',

    // --- Orientation ---
    'افقي': 'set_orientation_horizontal',
    'عرضي': 'set_orientation_horizontal',
    'landscape': 'set_orientation_horizontal',
    'horizontal': 'set_orientation_horizontal',
    'رأسي': 'set_orientation_vertical',
    'راسي': 'set_orientation_vertical',
    'طولي': 'set_orientation_vertical',
    'portrait': 'set_orientation_vertical',
    'vertical': 'set_orientation_vertical',

    // --- Tafseer ---
    'تفسير الايه': 'show_tafsir',
    'تفسير الاية': 'show_tafsir',
    'عرض التفسير': 'show_tafsir',
    'التفسير': 'show_tafsir',
    'تفسير': 'show_tafsir',
    'show tafseer': 'show_tafsir',
    'show tafsir': 'show_tafsir',
    'tafseer': 'show_tafsir',
    'tafsir': 'show_tafsir',
    'commentary': 'show_tafsir',
    'meaning': 'show_tafsir',
    'verse meaning': 'show_tafsir',

    // --- Auto Scroll ---
    'تشغيل التمرير التلقائى': 'toggle_auto_scroll',
    'تشغيل التمرير التلقائي': 'toggle_auto_scroll',
    'التمرير التلقائى': 'toggle_auto_scroll',
    'التمرير التلقائي': 'toggle_auto_scroll',
    'تمرير تلقائي': 'toggle_auto_scroll',
    'auto scroll': 'toggle_auto_scroll',
    'toggle auto scroll': 'toggle_auto_scroll',
    'start auto scroll': 'toggle_auto_scroll',
    'start scrolling': 'toggle_auto_scroll',
    'اسرع': 'faster_auto_scroll',
    'faster': 'faster_auto_scroll',
    'speed up': 'faster_auto_scroll',
    'ابطئ': 'slower_auto_scroll',
    'slower': 'slower_auto_scroll',
    'slow down': 'slower_auto_scroll',
    'ايقاف التمرير': 'pause_auto_scroll',
    'ايقاف مؤقت': 'pause_auto_scroll',
    'pause auto scroll': 'pause_auto_scroll',
    'pause scrolling': 'pause_auto_scroll',
    'pause': 'pause_auto_scroll',
    'اغلاق التمرير': 'stop_auto_scroll',
    'ايقاف كامل': 'stop_auto_scroll',
    'stop auto scroll': 'stop_auto_scroll',
    'stop scrolling': 'stop_auto_scroll',

    // --- Share & Modals ---
    'المشاركه': 'open_share',
    'مشاركه': 'open_share',
    'share': 'open_share',
    'اغلاق القائمه': 'close_modal',
    'اغلاق': 'close_modal',
    'close menu': 'close_modal',
    'close modal': 'close_modal',
    'close': 'close_modal',
    'dismiss': 'close_modal',

    // --- Bookmarks ---
    'الاشارات المرجعيه': 'open_bookmarks',
    'الاشارات المرجعية': 'open_bookmarks',
    'فتح العلامات': 'open_bookmarks',
    'العلامات': 'open_bookmarks',
    'bookmarks': 'open_bookmarks',
    'open bookmarks': 'open_bookmarks',
    'show bookmarks': 'open_bookmarks',
    'saved bookmarks': 'open_bookmarks',
    'حفظ الايه': 'save_bookmark',
    'حفظ الاية': 'save_bookmark',
    'حفظ علامة': 'save_bookmark',
    'save bookmark': 'save_bookmark',
    'add bookmark': 'save_bookmark',
    'bookmark': 'save_bookmark',
    'bookmark this': 'save_bookmark',
};

// Pre-normalize the map once for fast exact lookup
const NORMALIZED_RELATIVE_MAP: Map<string, string> = new Map(
    Object.entries(RELATIVE_COMMAND_MAP).map(([k, v]) => [normalizeArabic(k), v])
);

const NORMALIZED_THEME_MAP: Map<string, string> = new Map(
    Object.entries(THEME_NAME_MAP).map(([k, v]) => [normalizeArabic(k), v])
);

/**
 * Main parser for Arabic & English voice commands
 */
export const parseVoiceCommand = (
    text: string,
    surahNames: string[],
    customCommands: any[] = [],
    englishSurahNames: string[] = []
): ParsedCommand | null => {
    const normalized = normalizeArabic(text);
    if (!normalized) return null;

    const stripped = stripCommandPrefix(normalized);

    // 1. Check Custom Commands first (Dynamic user-defined commands)
    for (const cmd of customCommands) {
        if (!cmd?.phrase || !cmd?.action) continue;
        const normPhrase = normalizeArabic(cmd.phrase);
        if (normPhrase && (normalized === normPhrase || normalized.includes(normPhrase))) {
            return { action: cmd.action, originalText: text };
        }
    }

    // 2. Exact match against Global & Navigation commands (both raw & prefix-stripped)
    // Checked BEFORE actionVerbs so phrases like "شغل التمرير التلقائي" or "إيقاف التحكم الصوتي" match accurately.
    const directMatch = NORMALIZED_RELATIVE_MAP.get(normalized) || (stripped ? NORMALIZED_RELATIVE_MAP.get(stripped) : undefined);
    if (directMatch) {
        return { action: directMatch, originalText: text };
    }

    // 3. Extract Generic Numbers (Context-Aware)
    const genericNumberMatch = normalized.match(/\d+/);
    const wordNumber = arabicWordsToNumber(normalized);
    const extractedNumber = genericNumberMatch ? parseInt(genericNumberMatch[0], 10) : wordNumber;

    // 4. Font Size Control: "خط [رقم]" / "font size [number]"
    const fontRegex = /(?:خط|حجم الخط|font size|set font(?: size)?|font)\s+(?:الي|إلى|الى|to)?\s*([آ-يa-z\s\d.,]+)/i;
    const fontMatch = normalized.match(fontRegex);
    if (fontMatch) {
        const num = arabicWordsToNumber(fontMatch[1]);
        if (num) {
            return { action: 'set_font_size', params: { size: num }, originalText: text };
        }
    }

    // 5. Theme Control: "ثيم/لون [اسم اللون]" or "theme [color]" / "[color] mode"
    const themeRegex = /^(?:(?:change|set|switch)\s+)?(?:ثيم|سيم|لون|مظهر|theme|mode|color)\s+(?:to\s+)?([آ-يa-z\s]+)$/i;
    const themeSuffixRegex = /^([آ-يa-z\s]+)\s+(?:theme|mode)$/i;
    const themeMatch = normalized.match(themeRegex) || normalized.match(themeSuffixRegex);
    if (themeMatch) {
        const normThemeName = normalizeArabic(themeMatch[1]);
        const matchedTheme = NORMALIZED_THEME_MAP.get(normThemeName);
        if (matchedTheme) {
            return { action: 'set_theme', params: { theme: matchedTheme }, originalText: text };
        }
    }

    // Direct standalone theme names
    const standaloneTheme = NORMALIZED_THEME_MAP.get(normalized);
    if (standaloneTheme) {
        return { action: 'set_theme', params: { theme: standaloneTheme }, originalText: text };
    }

    // 6. Page Logic: "صفحة [رقم]" / "page [number]"
    const pageRegex = /(?:صفحه|صفحة|page)\s+([آ-يa-z\s\d]+)/i;
    const pageMatch = normalized.match(pageRegex);
    if (pageMatch) {
        const num = arabicWordsToNumber(pageMatch[1]);
        if (num && num >= 1 && num <= 604) {
            return { action: 'go_to_page', params: { page: Math.floor(num) }, originalText: text };
        }
    }

    // 7. Juz Logic: "جزء [رقم]" / "juz [number]" / "part [number]"
    const juzRegex = /(?:جزء|juz|juzz|part)\s+([آ-يa-z\s\d]+)/i;
    const juzMatch = normalized.match(juzRegex);
    if (juzMatch) {
        const num = arabicWordsToNumber(juzMatch[1]);
        if (num && num >= 1 && num <= 30) {
            return { action: 'go_to_juz', params: { juz: Math.floor(num) }, originalText: text };
        }
    }

    // 8. Surah & Ayah Logic (Arabic)
    for (let i = 0; i < surahNames.length; i++) {
        const surahName = normalizeArabic(surahNames[i]);
        if (surahName && normalized.includes(surahName)) {
            const surahId = i + 1;
            const ayahRegex = new RegExp(`${escapeRegex(surahName)}\\s+(?:ايه|آيه|آية|verse|ayah)?\\s*([آ-يa-z\\s\\d]+)`);
            const ayahMatch = normalized.match(ayahRegex);
            if (ayahMatch) {
                const ayahNum = arabicWordsToNumber(ayahMatch[1].trim());
                if (ayahNum && ayahNum >= 1 && ayahNum <= 286) {
                    return { action: 'go_to_ayah', params: { surah: surahId, ayah: Math.floor(ayahNum) }, originalText: text };
                }
            }
            return { action: 'go_to_surah', params: { surah: surahId }, originalText: text };
        }
    }

    // 9. Surah & Ayah Logic (English) — word-boundary safe
    if (englishSurahNames.length > 0 && /[a-zA-Z]/.test(normalized)) {
        const enText = stripped.replace(/^(?:surah|sura|sora|chapter)\s+/i, '').trim();
        for (let i = 0; i < englishSurahNames.length; i++) {
            const rawEn = englishSurahNames[i];
            if (!rawEn) continue;
            const fullNorm = rawEn.toLowerCase().replace(/['’`\-_]/g, ' ').replace(/\s+/g, ' ').trim();
            const shortNorm = normalizeEnglishSurahName(rawEn);

            // Try matching full normalized name first, then name without Al-/An-/etc.
            const candidates = fullNorm !== shortNorm ? [fullNorm, shortNorm] : [fullNorm];
            for (const cand of candidates) {
                if (!cand) continue;
                const surahBoundary = new RegExp(`\\b${escapeRegex(cand)}\\b`, 'i');
                if (surahBoundary.test(enText)) {
                    const surahId = i + 1;
                    const ayahRegex = new RegExp(`\\b${escapeRegex(cand)}\\b\\s+(?:ayah|aya|verse|number)?\\s*([a-z\\s\\d]+)`, 'i');
                    const ayahMatch = enText.match(ayahRegex);
                    if (ayahMatch) {
                        const ayahNum = englishWordsToNumber(ayahMatch[1].trim());
                        if (ayahNum && ayahNum >= 1 && ayahNum <= 286) {
                            return { action: 'go_to_ayah', params: { surah: surahId, ayah: Math.floor(ayahNum) }, originalText: text };
                        }
                    }
                    return { action: 'go_to_surah', params: { surah: surahId }, originalText: text };
                }
            }
        }
    }

    // 10. Action Verbs (Contextual Execution)
    const actionVerbs: Record<string, string> = {
        // Arabic
        'نزل': 'download', 'تحميل': 'download',
        'احذف': 'delete', 'مسح': 'delete',
        'شغل': 'play_audio', 'استماع': 'play_audio',
        'وقف': 'stop_audio', 'اسكت': 'stop_audio',
        'كبر': 'increase_font', 'صغر': 'decrease_font',
        'بحث': 'open_search',
        // English
        'download': 'download',
        'delete': 'delete',
        'play': 'play_audio',
        'stop': 'stop_audio',
        'search for': 'open_search',
        'search': 'open_search',
    };
    for (const [verb, action] of Object.entries(actionVerbs)) {
        const normVerb = normalizeArabic(verb);
        if (normalized === normVerb || normalized.startsWith(normVerb + ' ')) {
            const remaining = normalized.slice(normVerb.length).trim();
            return { action, params: { target: remaining }, originalText: text };
        }
    }

    // 11. Contextual Number (If just a number is spoken)
    if (extractedNumber && /^[آ-يa-z\s\d.,]+$/i.test(normalized)) {
        // Avoid treating arbitrary English phrases as numbers unless purely numeric or number words
        const isNumericText = /^\d+([.,]\d+)?$/.test(normalized) ||
            normalized.split(/\s+/).every(w =>
                ARABIC_NUMBERS_MAP[w] !== undefined ||
                ENGLISH_NUMBERS_MAP[w] !== undefined ||
                w === 'and' ||
                w === 'و'
            );
        if (isNumericText) {
            return { action: 'contextual_number', params: { value: extractedNumber }, originalText: text };
        }
    }

    // 12. UI Discovery Fallback (Voice-to-Click Engine)
    return { action: 'ui_discovery', params: { text: stripped || normalized }, originalText: text };
};
