export type ApprovedSourcePageId =
  | 'quran'
  | 'quran-horizontal'
  | 'tafseer'
  | 'listen'
  | 'memorization'
  | 'daily-wird'
  | 'nawawi'
  | 'hisn-muslim'
  | 'sabah-masaa'
  | 'adia'
  | 'tasbeeh'
  | 'ruqyah'
  | 'prayer-times'
  | 'salah-adhkar'
  | 'qibla'
  | 'calendar'
  | 'calculators'
  | 'habit-tracker'
  | 'prophetic-seerah'
  | 'divine-miracles'
  | 'asmaul-husna'
  | 'ten-promised'
  | 'wisdom'
  | 'hajj-umrah'
  | 'islamic-sites';

export interface ApprovedSourceItem {
  id: string;
  titleAr: string;
  titleEn: string;
  authorOrOrgAr?: string;
  authorOrOrgEn?: string;
  detailAr: string;
  detailEn: string;
}

export type ApprovedSourceIconName =
  | 'BookOpen'
  | 'LibraryBig'
  | 'Headphones'
  | 'ScrollText'
  | 'Shield'
  | 'ShieldPlus'
  | 'Sparkles'
  | 'HeartHandshake'
  | 'Clock'
  | 'Compass'
  | 'Calendar'
  | 'Scale'
  | 'ListChecks'
  | 'Landmark'
  | 'Star'
  | 'Award'
  | 'Users'
  | 'Quote'
  | 'MapPin'
  | 'Globe'
  | 'Mic';

export interface ApprovedSourcePage {
  id: ApprovedSourcePageId;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  iconName: ApprovedSourceIconName;
  items: ApprovedSourceItem[];
}

export const APPROVED_SOURCES_PAGES: ApprovedSourcePage[] = [
  {
    id: 'quran',
    titleAr: 'القرآن الكريم',
    titleEn: 'The Noble Qur\'an',
    subtitleAr: 'مصحف المدينة النبوية بالرسم العثماني، التفسير الميسر، أسباب النزول، المتشابهات، والإعراب',
    subtitleEn: 'Madinah Mushaf in Uthmani Script, Al-Tafseer Al-Muyassar, Asbab al-Nuzul, Mutashabihat & I\'rab',
    iconName: 'BookOpen',
    items: [
      {
        id: 'quran-uthmani',
        titleAr: 'مصحف المدينة النبوية بالرسم العثماني (رواية حفص عن عاصم)',
        titleEn: 'Madinah Mushaf in Uthmani Script (Hafs \'an \'Asim)',
        authorOrOrgAr: 'مجمع الملك فهد لطباعة المصحف الشريف بالمدينة المنورة',
        authorOrOrgEn: 'King Fahd Glorious Qur\'an Printing Complex (Madinah)',
        detailAr: 'نسخة مصحف المدينة النبوية برواية حفص عن عاصم (114 سورة، 6236 آية، 604 صفحات)؛ مستندة إلى قاعدتي البيانات quran-uthmani.json و quran-metadata.json.',
        detailEn: 'Standard Madinah Mushaf edition in Hafs \'an \'Asim (114 Surahs, 6,236 Ayahs, 604 pages) based on quran-uthmani.json and quran-metadata.json.',
      },
      {
        id: 'quran-en-saheeh',
        titleAr: 'ترجمة معاني القرآن الكريم إلى اللغة الإنجليزية (Saheeh International)',
        titleEn: 'The Qur\'an: Arabic Text with Corresponding English Meanings (Saheeh International)',
        authorOrOrgAr: 'دار أبو القاسم للنشر — جدة (Saheeh International)',
        authorOrOrgEn: 'Abul-Qasim Publishing House / Dar Makkah International',
        detailAr: 'المجلد الكامل لترجمة معاني القرآن الكريم إلى الإنجليزية (114 سورة) المعتمد في قاعدة بيانات en.json.',
        detailEn: 'Complete single-volume Saheeh International English translation of all 114 Surahs (en.json).',
      },
      {
        id: 'quran-meanings-muyassar',
        titleAr: 'التفسير الميسر',
        titleEn: 'Al-Tafseer Al-Muyassar',
        authorOrOrgAr: 'نخبة من العلماء بإشراف مجمع الملك فهد لطباعة المصحف الشريف',
        authorOrOrgEn: 'Committee of Scholars — King Fahd Glorious Qur\'an Printing Complex',
        detailAr: 'النسخة المعتمدة من كتاب «التفسير الميسر» الصادر عن مجمع الملك فهد لطباعة المصحف الشريف (tafseer.json).',
        detailEn: 'Official edition of Al-Tafseer Al-Muyassar published by King Fahd Glorious Qur\'an Printing Complex (tafseer.json).',
      },
      {
        id: 'quran-waqf-tajweed',
        titleAr: 'علم الوقف والابتداء وأحكام التجويد',
        titleEn: 'Qur\'anic Pause Marks (Waqf) & Tajweed',
        authorOrOrgAr: 'الإمام أبو عمرو الداني، الحافظ ابن الجزري، ولجنة مراجعة مصحف المدينة',
        authorOrOrgEn: 'Imam Abu \'Amr al-Dani, Hafiz Ibn al-Jazari & Madinah Mushaf Review Committee',
        detailAr: '«المكتفى في الوقف والابتدا» لأبي عمرو الداني، و«منار الهدى» للأشموني، و«التمهيد» و«النشر في القراءات العشر» لابن الجزري.',
        detailEn: 'Al-Muktafa fi al-Waqf (Al-Dani), Manar al-Huda, Al-Tamhid and Al-Nashr fi al-Qira\'at al-\'Ashr (Ibn al-Jazari).',
      },
      {
        id: 'quran-mutashabihat',
        titleAr: 'المتشابهات اللفظية في القرآن الكريم',
        titleEn: 'Qur\'anic Mutashabihat (Verbal Parallelism)',
        authorOrOrgAr: 'الخطيب الإسكافي، برهان الدين الكرماني، وابن الزبير الغرناطي',
        authorOrOrgEn: 'Al-Khatib al-Iskafi, Burhan al-Din al-Kirmani & Ibn al-Zubayr al-Gharnati',
        detailAr: '«درة التنزيل وغرة التأويل» للخطيب الإسكافي، و«البرهان في توجيه متشابه القرآن» للكرماني، و«ملاك التأويل» للغرناطي.',
        detailEn: 'Durrat al-Tanzil (Al-Iskafi), Al-Burhan (Al-Kirmani), and Malak al-Ta\'wil (Ibn al-Zubayr al-Gharnati).',
      },
      {
        id: 'quran-asbab-nuzul',
        titleAr: 'كتب أسباب النزول وموسوعات قصص السور',
        titleEn: 'Asbab Al-Nuzul & Surah Stories Compendia',
        authorOrOrgAr: 'الواحدي، السيوطي، الطبري، ابن كثير، القرطبي، والبغوي',
        authorOrOrgEn: 'Al-Wahidi, Al-Suyuti, Al-Tabari, Ibn Kathir, Al-Qurtubi & Al-Baghawi',
        detailAr: '«أسباب نزول القرآن» للواحدي، «لباب النقول» للسيوطي، «جامع البيان» للطبري، «تفسير القرآن العظيم» لابن كثير، و«الجامع لأحكام القرآن» للقرطبي.',
        detailEn: 'Asbab Nuzul al-Qur\'an (Al-Wahidi), Lubab al-Nuqul (Al-Suyuti), Tafsir al-Tabari, Tafsir Ibn Kathir, and Tafsir al-Qurtubi.',
      },
      {
        id: 'quran-irab',
        titleAr: 'إعراب القرآن الكريم',
        titleEn: 'Qur\'anic Syntax (I\'rab)',
        authorOrOrgAr: 'أبو جعفر النحاس، أبو البقاء العكبري، والسمين الحلبي',
        authorOrOrgEn: 'Abu Ja\'far al-Nahhas, Abu al-Baqa\' al-\'Ukbari & Al-Samin al-Halabi',
        detailAr: '«إعراب القرآن» للنحاس، «التبيان في إعراب القرآن» للعكبري، و«الدر المصون في علوم الكتاب المكنون» للسمين الحلبي.',
        detailEn: 'I\'rab al-Qur\'an (Al-Nahhas), Al-Tibyan (Al-\'Ukbari), and Al-Durr al-Masun (Al-Samin al-Halabi).',
      },
    ],
  },
  {
    id: 'quran-horizontal',
    titleAr: 'القراءة الأفقية',
    titleEn: 'Horizontal Reading',
    subtitleAr: 'إصدار مصحف المدينة النبوية 15 سطراً (QPC v1)، خطوط الصفحات الـ 604',
    subtitleEn: '15-line King Fahd Madinah Mushaf (QPC v1) & 604 page glyph fonts',
    iconName: 'BookOpen',
    items: [
      {
        id: 'qpc-madinah-15-lines',
        titleAr: 'إصدار مصحف المدينة النبوية ١٥ سطراً — قاعدة بيانات QPC v1',
        titleEn: '15-Line Madinah Mushaf Edition — QPC v1 Layout & WBW Glyphs',
        authorOrOrgAr: 'مجمع الملك فهد لطباعة المصحف الشريف بالمدينة المنورة',
        authorOrOrgEn: 'King Fahd Glorious Qur\'an Printing Complex (QPC / QUL)',
        detailAr: 'قاعدتا البيانات القياسيتان لمصحف المدينة النبوية ذي الأسطر الخمسة عشر (604 صفحات): qpc-v1-15-lines.json و qpc-v1-glyph-codes-wbw.json.',
        detailEn: 'Official 15-line Madinah Mushaf structural and glyph-code datasets across all 604 pages.',
      },
      {
        id: 'qpc-madinah-page-fonts',
        titleAr: 'مجموعة خطوط صفحات مصحف المدينة النبوية (الصفحات 1 – 604)',
        titleEn: 'King Fahd Madinah Mushaf Per-Page Glyph Fonts (Pages 1–604)',
        authorOrOrgAr: 'مجمع الملك فهد لطباعة المصحف الشريف — إصدار خطوط QPC v1 الصفحية',
        authorOrOrgEn: 'King Fahd Glorious Qur\'an Printing Complex — QPC v1 Per-Page WOFF2 Fonts',
        detailAr: 'سلسلة ملفات الخطوط الرسمية الخاصة بكل صفحة من صفحات مصحف المدينة الـ 604 (p1.woff2 إلى p604.woff2).',
        detailEn: 'Complete set of 604 dedicated per-page Mushaf glyph font files.',
      },
    ],
  },
  {
    id: 'tafseer',
    titleAr: 'التفاسير المعتمدة',
    titleEn: 'Approved Tafseers',
    subtitleAr: 'مجلدات كتب التفسير المعتمدة باللغتين العربية والإنجليزية ومنصات النشر القرآنية',
    subtitleEn: 'Classical and contemporary Arabic & English Tafseer volumes and Qur\'an APIs',
    iconName: 'LibraryBig',
    items: [
      {
        id: 'tafseer-jalalayn',
        titleAr: 'تفسير الجلالين',
        titleEn: 'Tafseer Al-Jalalayn',
        authorOrOrgAr: 'الإمام جلال الدين المحلي والإمام جلال الدين السيوطي',
        authorOrOrgEn: 'Imam Jalal ad-Din al-Mahalli & Imam Jalal ad-Din as-Suyuti',
        detailAr: 'الكتاب الكامل لـ «تفسير القرآن العظيم» المعروف بتفسير الجلالين؛ مدمج في ملف ar.jalalayn.json مع مصدر AlQuran Cloud API.',
        detailEn: 'Complete classical volume of Tafseer Al-Jalalayn, bundled in ar.jalalayn.json.',
      },
      {
        id: 'tafseer-muyassar',
        titleAr: 'التفسير الميسر',
        titleEn: 'Al-Tafseer Al-Muyassar',
        authorOrOrgAr: 'نخبة من العلماء بإشراف مجمع الملك فهد لطباعة المصحف الشريف',
        authorOrOrgEn: 'Scholars of King Fahd Glorious Qur\'an Printing Complex',
        detailAr: 'كتاب «التفسير الميسر» الصادر عن مجمع الملك فهد لطباعة المصحف الشريف بالمدينة المنورة (tafseer.json).',
        detailEn: 'Al-Tafseer Al-Muyassar published by King Fahd Glorious Qur\'an Printing Complex (tafseer.json).',
      },
      {
        id: 'tafseer-baghawi',
        titleAr: 'تفسير البغوي (معالم التنزيل)',
        titleEn: 'Tafseer Al-Baghawi (Ma\'alim al-Tanzil)',
        authorOrOrgAr: 'الإمام محيي السنة أبو محمد الحسين بن مسعود البغوي',
        authorOrOrgEn: 'Imam Abu Muhammad al-Husayn ibn Mas\'ud al-Baghawi',
        detailAr: 'موسوعة «معالم التنزيل في تفسير القرآن» للإمام البغوي في 8 مجلدات عبر AlQuran Cloud API.',
        detailEn: 'Eight-volume narration-based classical Tafseer Ma\'alim al-Tanzil by Imam al-Baghawi.',
      },
      {
        id: 'tafseer-qurtubi',
        titleAr: 'تفسير القرطبي (الجامع لأحكام القرآن)',
        titleEn: 'Tafseer Al-Qurtubi (Al-Jami\' li-Ahkam al-Qur\'an)',
        authorOrOrgAr: 'الإمام أبو عبد الله محمد بن أحمد الأنصاري القرطبي',
        authorOrOrgEn: 'Imam Abu Abdullah Muhammad ibn Ahmad al-Qurtubi',
        detailAr: '«الجامع لأحكام القرآن والمبين لما تضمنه من السنة وآي الفرقان» للإمام القرطبي في 24 جزءاً.',
        detailEn: 'Complete 20-volume / 24-part encyclopedic exegesis Al-Jami\' li-Ahkam al-Qur\'an by Imam al-Qurtubi.',
      },
      {
        id: 'tafseer-waseet',
        titleAr: 'التفسير الوسيط للقرآن الكريم',
        titleEn: 'Al-Tafseer Al-Waseet',
        authorOrOrgAr: 'فضيلة الأستاذ الدكتور محمد سيد طنطاوي',
        authorOrOrgEn: 'Prof. Dr. Muhammad Sayyid Tantawi',
        detailAr: 'موسوعة «التفسير الوسيط للقرآن الكريم» في 15 مجلداً عبر AlQuran Cloud API.',
        detailEn: 'Fifteen-volume contemporary commentary Al-Tafseer Al-Waseet by Dr. Muhammad Sayyid Tantawi.',
      },
      {
        id: 'tafseer-en-ibn-kathir',
        titleAr: 'مختصر تفسير ابن كثير — النسخة الإنجليزية',
        titleEn: 'Tafsir Ibn Kathir — Abridged English Edition',
        authorOrOrgAr: 'الحافظ عماد الدين ابن كثير — ترجمة دار السلام',
        authorOrOrgEn: 'Hafiz Ibn Kathir — Darussalam English Edition (QuranCDN)',
        detailAr: '«تفسير القرآن العظيم» للحافظ ابن كثير (المختصر الإنجليزي الصادر عن دار السلام في 10 مجلدات) عبر QuranCDN.',
        detailEn: 'Ten-volume Darussalam English abridged edition of Tafsir al-Qur\'an al-\'Azim by Ibn Kathir.',
      },
    ],
  },
  {
    id: 'listen',
    titleAr: 'الاستماع للقرآن',
    titleEn: 'Listen to Quran',
    subtitleAr: 'مكتبات التلاوات الصوتية الرسمية، شبكة خوادم MP3Quran و AlQuran Cloud',
    subtitleEn: 'Official recitation audio libraries, MP3Quran server nodes & AlQuran Cloud CDN',
    iconName: 'Headphones',
    items: [
      {
        id: 'audio-mp3quran',
        titleAr: 'المكتبة الصوتية للقرآن الكريم (MP3Quran.net)',
        titleEn: 'MP3Quran.net Official Audio Library & Reciter Directories',
        authorOrOrgAr: 'منصة MP3Quran.net (API v3 والخوادم الصوتية الرسمية)',
        authorOrOrgEn: 'MP3Quran.net (API v3 & Official Audio Servers)',
        detailAr: 'أرشيف تلاوات السور الكاملة بمختلف الروايات (حفص، ورش، قالون، وغيرها)، مع ملفي الفهرسة المحليين partialRecitersSurahs.json و recitersEnglishMap.json.',
        detailEn: 'Full-Surah recitation archive across multiple Riwayat alongside bundled reciter indexes partialRecitersSurahs.json and recitersEnglishMap.json.',
      },
      {
        id: 'audio-everyayah',
        titleAr: 'أرشيف تلاوات الآيات (EveryAyah.com و Islamic Network)',
        titleEn: 'Ayah-by-Ayah Audio Archives (EveryAyah.com & Islamic Network)',
        authorOrOrgAr: 'منصة EveryAyah.com وشبكة AlQuran Cloud (cdn.islamic.network)',
        authorOrOrgEn: 'EveryAyah.com & AlQuran Cloud / cdn.islamic.network',
        detailAr: 'تسجيلات الآيات المفردة لمشاهير القراء (المرتل، المجود، المصحف المعلم للشيخ الحصري والمنشاوي)، وتسجيلات الترجمة الإنجليزية للشيخ بصفر وإبراهيم والك.',
        detailEn: 'Verse-by-verse Murattal, Mujawwad, and Teacher editions (Al-Husary & Al-Minshawy) and English audio by Abdullah Basfar and Ibrahim Walk.',
      },
    ],
  },
  {
    id: 'memorization',
    titleAr: 'التحفيظ',
    titleEn: 'Quran Memorization',
    subtitleAr: 'مناهج وحفظ القرآن الكريم، جدول المراجعة الذكي (SM-2)، والتكرار التراكمي',
    subtitleEn: 'Quran Hifz methodologies, SM-2 spaced repetition review schedule & cumulative tracking',
    iconName: 'ScrollText',
    items: [
      {
        id: 'hifz-sm2-algorithm',
        titleAr: 'خوارزمية التكرار المتباعد (SM-2) وجدول المراجعة الذكي',
        titleEn: 'SM-2 Spaced Repetition Algorithm & Smart Review Scheduler',
        authorOrOrgAr: 'نظام SuperMemo SM-2 المعتمد في خوارزميات التثبيت والحفظ',
        authorOrOrgEn: 'SuperMemo SM-2 Spaced Repetition Algorithm adapted for Qur\'an Memorization',
        detailAr: 'خوارزمية التكرار المتباعد (SuperMemo SM-2) المبرمجة لتنظيم مواعيد مراجعة المقاطع المحفوظة وترسيخها في الذاكرة طويلة المدى.',
        detailEn: 'SuperMemo SM-2 spaced repetition scheduling engine optimized for Qur\'an memorization and retention tracking.',
      },
      {
        id: 'hifz-madinah-grid',
        titleAr: 'تقسيم صفحات مصحف المدينة النبوية ومناهج الحفظ الموروثة',
        titleEn: 'Madinah Mushaf Grid (604 Pages / 30 Juz) & Traditional Hifz Methods',
        authorOrOrgAr: 'مصحف المدينة النبوية (604 صفحات / 30 جزءاً / 240 ربعاً) والمناهج التربوية',
        authorOrOrgEn: 'Madinah Mushaf 604-page division and Shanqiti 3×3 repetition method',
        detailAr: 'حدود الأجزاء والأحزاب والأرباع والصفحات في مصحف المدينة، والمناهج التربوية في حفظ القرآن ومراجعته كالطريقة الشنقيطية (التكرار الثلاثي) والتثبيت الرباعي.',
        detailEn: 'Standard Madinah Mushaf page/Juz/Hizb-quarter boundaries paired with the Shanqiti 3×3 repetition method.',
      },
    ],
  },
  {
    id: 'daily-wird',
    titleAr: 'الورد اليومي',
    titleEn: 'Daily Quran Wird',
    subtitleAr: 'خطط الورد اليومي، الختمات القرآنية، والمتابعة الإنجازية',
    subtitleEn: 'Daily Wird reading schedules, Khatmah planning & progress tracking',
    iconName: 'ListChecks',
    items: [
      {
        id: 'wird-khatmah-planning',
        titleAr: 'جداول توزيع الأجزاء والأحزاب والختمات القرآنية',
        titleEn: 'Khatmah Schedule & Hizb/Juz Distribution Standards',
        authorOrOrgAr: 'السنة النبوية الشريفة ومقسّم الأحزاب في مصحف المدينة النبوية',
        authorOrOrgEn: 'Prophetic Sunnah & Madinah Mushaf Hizb/Rub\' division standards',
        detailAr: 'جداول الختمات القرآنية (ختمة القرآن في شهر، أسبوعين، أو أسبوع)، وتوزيع الأوراد اليومية بحسب الأجزاء والأحزاب والأرباع.',
        detailEn: 'Khatmah planning schedules (30-day, 14-day, 7-day completion) and daily Juz/Hizb reading distribution.',
      },
    ],
  },
  {
    id: 'nawawi',
    titleAr: 'الأربعون النووية',
    titleEn: 'An-Nawawi\'s Forty Hadith',
    subtitleAr: 'المتن والتتمة (42 حديثاً)، دواوين التخريج، مجلدات الشروح، والأرشيف الصوتي',
    subtitleEn: 'Forty Hadith text & completion, Hadith Takhrij books, commentary volumes & audio archive',
    iconName: 'ScrollText',
    items: [
      {
        id: 'nawawi-matn',
        titleAr: 'كتاب «الأربعين النووية» وتتمتها (٤٢ حديثاً)',
        titleEn: 'Kitab al-Arba\'in al-Nawawiyyah & Ibn Rajab\'s Completion (42 Hadiths)',
        authorOrOrgAr: 'الإمام محيي الدين النووي والحافظ زين الدين ابن رجب الحنبلي',
        authorOrOrgEn: 'Imam Yahya ibn Sharaf al-Nawawi & Hafiz Ibn Rajab al-Hanbali',
        detailAr: 'المتن الكامل للأحاديث الاثنين والأربعين للإمام النووي رحمه الله مع الأحاديث الثمانية المتممة للحافظ ابن رجب رحمه الله.',
        detailEn: 'Complete Arabic text and English translation of Imam al-Nawawi\'s collection with the additional Hadiths appended by Hafiz Ibn Rajab.',
      },
      {
        id: 'nawawi-commentaries',
        titleAr: 'شروح الأربعين النووية',
        titleEn: 'Commentaries on the Forty Hadith',
        authorOrOrgAr: 'النووي، ابن دقيق العيد، ابن رجب الحنبلي، والشيخ ابن عثيمين',
        authorOrOrgEn: 'Al-Nawawi, Ibn Daqiq al-\'Id, Ibn Rajab al-Hanbali & Sheikh Ibn \'Uthaymeen',
        detailAr: '«شرح الأربعين النووية» للنووي، «جامع العلوم والحكم» لابن رجب (مجلدان)، وشرح الأربعين للشيخ ابن عثيمين.',
        detailEn: 'Sharh al-Arba\'in (Al-Nawawi), Jami\' al-\'Ulum wa al-Hikam (Ibn Rajab, 2 vols), and Sharh al-Arba\'in (Ibn \'Uthaymeen).',
      },
    ],
  },
  {
    id: 'hisn-muslim',
    titleAr: 'حصن المسلم',
    titleEn: 'Hisn Al-Muslim',
    subtitleAr: 'كتاب حصن المسلم من أذكار الكتاب والسنة، أصول تخريجه في كتب السنة النبوية',
    subtitleEn: 'Kitab Hisn Al-Muslim (Fortress of the Muslim) & primary Hadith attributions',
    iconName: 'Shield',
    items: [
      {
        id: 'hisn-qahtani',
        titleAr: 'كتاب «حصن المسلم من أذكار الكتاب والسنة»',
        titleEn: 'Kitab Hisn Al-Muslim (Fortress of the Muslim)',
        authorOrOrgAr: 'فضيلة الشيخ الدكتور سعيد بن علي بن وهف القحطاني رحمه الله',
        authorOrOrgEn: 'Dr. Sa\'id ibn Ali ibn Wahf al-Qahtani',
        detailAr: 'الكتاب الكامل «حصن المسلم من أذكار الكتاب والسنة» للشيخ سعيد القحطاني، مع قاعدة البيانات المهيكلة @kazishariar/hisnul-muslim-data.',
        detailEn: 'Complete text of Hisn Al-Muslim by Sheikh Sa\'id al-Qahtani alongside the structured dataset.',
      },
      {
        id: 'hisn-takhrij',
        titleAr: 'دواوين السنة ومراجع التخريج المعتمدة',
        titleEn: 'Primary Hadith & Takhrij Volumes Cited by the Author',
        authorOrOrgAr: 'الأئمة الستة، أحمد، مالك، الحاكم، ابن السني، والألباني',
        authorOrOrgEn: 'The Six Compilers, Ahmad, Malik, Al-Hakim, Ibn al-Sunni & Al-Albani',
        detailAr: 'صحيح البخاري، صحيح مسلم، السنن الأربعة، مسند أحمد، موطأ مالك، مستدرك الحاكم، «عمل اليوم والليلة» لابن السني، وتحقيقات الشيخ الألباني.',
        detailEn: 'Sahihayn, the Four Sunan, Musnad Ahmad, Muwatta Malik, Al-Mustadrak, \'Amal al-Yawm (Ibn al-Sunni), and Al-Albani verifications.',
      },
    ],
  },
  {
    id: 'sabah-masaa',
    titleAr: 'الأذكار',
    titleEn: 'Adhkar',
    subtitleAr: 'أذكار الصباح والمساء، أذكار النوم، الاستيقاظ، والأيام والليالي',
    subtitleEn: 'Morning, evening, sleep, awakening and daily Adhkar compendia',
    iconName: 'Sparkles',
    items: [
      {
        id: 'adhkar-sources',
        titleAr: 'مصادر أذكار الصباح والمساء والنوم والأذكار العامة',
        titleEn: 'Sources for Morning, Evening, Sleep & Daily Adhkar',
        authorOrOrgAr: 'القرآن الكريم، الصحيحان، السنن الأربعة، النووي، وابن تيمية',
        authorOrOrgEn: 'Qur\'an, Sahihayn, The Four Sunan, Al-Nawawi & Ibn Taymiyyah',
        detailAr: 'القرآن الكريم، صحيح البخاري، صحيح مسلم، «الأذكار» للإمام النووي، «الكلم الطيب» لشيخ الإسلام ابن تيمية، «الوابل الصيب» لابن القيم، و«حصن المسلم».',
        detailEn: 'The Noble Qur\'an, Sahih al-Bukhari, Sahih Muslim, Al-Adhkar (Al-Nawawi), Al-Kalim al-Tayyib (Ibn Taymiyyah), and Hisn Al-Muslim.',
      },
    ],
  },
  {
    id: 'adia',
    titleAr: 'الأدعية',
    titleEn: 'Supplications',
    subtitleAr: 'الأدعية القرآنية وأدعية الأنبياء عليهم السلام، والأدعية النبوية المأثورة',
    subtitleEn: 'Qur\'anic supplications, prayers of the Prophets & Prophetic Du\'as',
    iconName: 'HeartHandshake',
    items: [
      {
        id: 'adia-quranic',
        titleAr: 'الأدعية القرآنية وأدعية الأنبياء عليهم السلام',
        titleEn: 'Qur\'anic Supplications & Prayers of the Prophets',
        authorOrOrgAr: 'القرآن الكريم',
        authorOrOrgEn: 'The Noble Qur\'an',
        detailAr: 'القرآن الكريم (سور البقرة، آل عمران، الأعراف، إبراهيم، الأنبياء، الفرقان، وغيرها من مواضع الدعاء القرآني).',
        detailEn: 'The Noble Qur\'an across Al-Baqarah, Ali \'Imran, Al-A\'raf, Ibrahim, Al-Anbiya, Al-Furqan, and other Surahs.',
      },
      {
        id: 'adia-prophetic',
        titleAr: 'مصنفات ودواوين الأدعية النبوية المأثورة',
        titleEn: 'Hadith Collections & Classical Du\'a Compendia',
        authorOrOrgAr: 'أئمة الحديث والصحاح والسنن والمسانيد والمعاجم',
        authorOrOrgEn: 'Compilers of the Sahihs, Sunan, Musnads & Ma\'ajim',
        detailAr: 'صحيح البخاري، صحيح مسلم، جامع الترمذي، سنن أبي داود، سنن النسائي، مسند الإمام أحمد، وكتاب «الدعاء» للحافظ الطبراني.',
        detailEn: 'Bukhari, Muslim, Tirmidhi, Abu Dawud, Nasa\'i, Musnad Ahmad, and Al-Tabarani\'s Kitab al-Du\'a.',
      },
    ],
  },
  {
    id: 'tasbeeh',
    titleAr: 'التسبيح',
    titleEn: 'Tasbeeh',
    subtitleAr: 'صيغ التسبيح والتحميد والتكبير والاستغفار والباقيات الصالحات',
    subtitleEn: 'Formulas of Tasbeeh, Tahmeed, Takbeer, Istighfar & Baqiyat Salihat',
    iconName: 'Sparkles',
    items: [
      {
        id: 'tasbeeh-sources',
        titleAr: 'مصادر صيغ التسبيح والباقيات الصالحات في الصحاح والسنن',
        titleEn: 'Sources for Tasbeeh & Glorification Formulas in Sahihayn and Sunan',
        authorOrOrgAr: 'أبواب الذكر والدعوات في صحيح البخاري وصحيح مسلم والسنن',
        authorOrOrgEn: 'Books of Dhikr & Supplications in Sahih al-Bukhari & Sahih Muslim',
        detailAr: 'صحيح البخاري (كتاب الدعوات)، صحيح مسلم (كتاب الذكر والدعاء والتوبة والاستغفار)، جامع الترمذي، وسنن أبي داود والنسائي.',
        detailEn: 'Sahih al-Bukhari (Kitab al-Da\'awat), Sahih Muslim (Kitab al-Dhikr), Jami\' al-Tirmidhi, Sunan Abi Dawud, and Sunan al-Nasa\'i.',
      },
    ],
  },
  {
    id: 'ruqyah',
    titleAr: 'الرقية الشرعية',
    titleEn: 'Sharia Ruqyah',
    subtitleAr: 'آيات الشفاء والتحصين من القرآن الكريم، ودواوين السنة والطب النبوي',
    subtitleEn: 'Healing verses from the Qur\'an, Sunan chapters & Prophetic Medicine compendia',
    iconName: 'ShieldPlus',
    items: [
      {
        id: 'ruqyah-quran',
        titleAr: 'آيات الشفاء والسكينة والتحصين من القرآن الكريم',
        titleEn: 'Verses of Healing & Protection from the Noble Qur\'an',
        authorOrOrgAr: 'القرآن الكريم',
        authorOrOrgEn: 'The Noble Qur\'an',
        detailAr: 'القرآن الكريم: سورة الفاتحة، آية الكرسي، خواتيم البقرة، آيات الشفاء في التوبة ويونس والنحل والإسراء والشعراء وفصلت، والمعوذات.',
        detailEn: 'The Noble Qur\'an: Al-Fatihah, Ayat al-Kursi, closing of Al-Baqarah, healing verses, and Al-Mu\'awwidhat.',
      },
      {
        id: 'ruqyah-sunnah',
        titleAr: 'دواوين الحديث ومؤلفات الرقية الشرعية والطب النبوي',
        titleEn: 'Hadith Chapters & Classical Works on Sharia Ruqyah',
        authorOrOrgAr: 'البخاري، مسلم، النووي، وابن قيم الجوزية',
        authorOrOrgEn: 'Bukhari, Muslim, Al-Nawawi & Ibn al-Qayyim',
        detailAr: 'صحيح البخاري (كتاب الطب)، صحيح مسلم (كتاب السلام)، «الأذكار» للنووي، وكتاب «الطب النبوي» (من زاد المعاد) لابن قيم الجوزية.',
        detailEn: 'Sahih al-Bukhari (Kitab al-Tibb), Sahih Muslim (Kitab al-Salam), Al-Adhkar (Al-Nawawi), and Al-Tibb al-Nabawi (Ibn al-Qayyim).',
      },
    ],
  },
  {
    id: 'prayer-times',
    titleAr: 'مواقيت الصلاة',
    titleEn: 'Prayer Times',
    subtitleAr: 'المراجع الفلكية والفقهية لحساب المواقيت، الهيئات الشرعية الـ 12 المعتمدة',
    subtitleEn: 'Astronomical & Fiqh calculation references, 12 official Awqaf authorities',
    iconName: 'Clock',
    items: [
      {
        id: 'prayer-astronomical-refs',
        titleAr: 'المراجع والمكتبات الفلكية لحساب المواقيت',
        titleEn: 'Astronomical Algorithms & Prayer Calculation Libraries',
        authorOrOrgAr: 'خوارزميات Jean Meeus الفلكية ومكتبة Adhan وواجهة AlAdhan API',
        authorOrOrgEn: 'Jean Meeus Astronomical Algorithms, Adhan Library & AlAdhan API',
        detailAr: 'كتاب *Astronomical Algorithms* لعالم الفلك Jean Meeus، ومكتبة `Adhan` الفلكية (Batoul Apps)، ومحرك الحساب المدمج (`PrayerCalculationEngine`).',
        detailEn: 'Jean Meeus\'s *Astronomical Algorithms*, the `Adhan` calculation library, and native `PrayerCalculationEngine`.',
      },
      {
        id: 'prayer-12-authorities',
        titleAr: 'الهيئات والمجامع الفلكية والشرعية الـ 12 المعتمدة',
        titleEn: '12 Recognized Global Islamic Astronomical & Awqaf Authorities',
        authorOrOrgAr: 'المجامع الفقهية وهيئات المواقيت الإسلامية الرسمية حول العالم',
        authorOrOrgEn: 'Official Islamic Awqaf Ministries & Astronomical Bodies Worldwide',
        detailAr: '1) جامعة أم القرى، 2) الهيئة المصرية العامة للمساحة، 3) رابطة العالم الإسلامي (MWL)، 4) جامعة العلوم الإسلامية بكراتشي، 5) ISNA، 6) دائرة الشؤون الإسلامية بدبي، 7) أوقاف الكويت، 8) أوقاف قطر، 9) Diyanet التركية، 10) MUIS سنغافورة، 11) لجنة رؤية الهلال، 12) جامعة طهران.',
        detailEn: 'Umm Al-Qura, Egyptian Survey Authority, MWL, Karachi, ISNA, Dubai IACAD, Kuwait, Qatar, Diyanet, MUIS, Moonsighting Committee, and Tehran.',
      },
    ],
  },
  {
    id: 'salah-adhkar',
    titleAr: 'أذكار الصلاة',
    titleEn: 'Prayer Dhikr',
    subtitleAr: 'أذكار الاستفتاح، الركوع، الرفع، السجود، الجلوس بين السجدتين، والتشهد',
    subtitleEn: 'Opening supplication, ruku, sujud, sitting between prostrations & tashahhud Adhkar',
    iconName: 'Sparkles',
    items: [
      {
        id: 'salah-adhkar-sources',
        titleAr: 'مصادر أذكار الصلاة وصفة صلاة النبي ﷺ',
        titleEn: 'Sources for Prayer Adhkar & The Prophet\'s Prayer Description',
        authorOrOrgAr: 'الصحيحان، السنن الأربعة، الإمام النووي، والشيخ الألباني',
        authorOrOrgEn: 'Sahihayn, The Four Sunan, Al-Nawawi & Al-Albani',
        detailAr: 'صحيح البخاري، صحيح مسلم، سنن أبي داود، جامع الترمذي، سنن النسائي، سنن ابن ماجه، وكتاب «صفة صلاة النبي ﷺ» للشيخ الألباني رحمه الله.',
        detailEn: 'Sahihayn, the Four Sunan, and Sifat Salah al-Nabi by Sheikh Al-Albani.',
      },
    ],
  },
  {
    id: 'qibla',
    titleAr: 'البوصلة',
    titleEn: 'Compass & Qibla',
    subtitleAr: 'المراجع الجيوديسية، إحداثيات الكعبة المشرفة، مكتبة SunCalc، ومزودو الخرائط',
    subtitleEn: 'Geodesic references, Kaaba exact coordinates, SunCalc & cartographic providers',
    iconName: 'Compass',
    items: [
      {
        id: 'qibla-great-circle',
        titleAr: 'المرجع الجيوديسي وإحداثيات الكعبة المشرفة',
        titleEn: 'Geodesic Reference & Exact Kaaba Coordinates',
        authorOrOrgAr: 'النظام الجيوديسي العالمي WGS 84 ومعادلات المثلثات الكروية',
        authorOrOrgEn: 'WGS 84 Geodetic Standard & Spherical Trigonometry',
        detailAr: 'الإحداثيات الجغرافية المرجعية للكعبة المشرفة (21.4225° N, 39.8262° E) ومعادلات مسار الدائرة العظمى (Great-Circle Azimuth).',
        detailEn: 'Verified reference coordinates of the Holy Kaaba (21.4225° N, 39.8262° E) paired with spherical great-circle bearing formulas.',
      },
      {
        id: 'qibla-map-providers',
        titleAr: 'مزودو الخرائط والصور الفضائية والتضاريس',
        titleEn: 'Cartographic, Satellite & Elevation Data Providers',
        authorOrOrgAr: 'OpenStreetMap، MapLibre GL / OpenFreeMap، و Esri ArcGIS',
        authorOrOrgEn: 'OpenStreetMap, MapLibre GL / OpenFreeMap & Esri ArcGIS',
        detailAr: 'بيانات خرائط `OpenStreetMap` و `OpenFreeMap` وصور الأقمار الصناعية `Esri ArcGIS World Imagery`.',
        detailEn: '`OpenStreetMap`, `OpenFreeMap`, and `Esri ArcGIS World Imagery` satellite tiles.',
      },
    ],
  },
  {
    id: 'calendar',
    titleAr: 'التقويم',
    titleEn: 'Hijri Calendar',
    subtitleAr: 'تقويم أم القرى الرسمي، مكتبات التحويل الفلكي، وكتب المواسم والفضائل النبوية',
    subtitleEn: 'Umm al-Qura calendar standard, conversion libraries & Sunnah season treatises',
    iconName: 'Calendar',
    items: [
      {
        id: 'calendar-3tier',
        titleAr: 'معايير ومراجع التحويل بين التقويمين الهجري والميلادي',
        titleEn: 'Umm al-Qura Standard & Hijri/Gregorian Conversion Engines',
        authorOrOrgAr: 'تقويم أم القرى (مدينة الملك عبد العزيز للعلوم والتقنية) ومكتبة moment-hijri',
        authorOrOrgEn: 'Official Umm al-Qura Calendar (KACST) & moment-hijri',
        detailAr: 'البيانات الرسمية لتقويم أم القرى المدمجة في معيار التدويل `Intl ICU islamic-umalqura` ومكتبة `moment-hijri`.',
        detailEn: 'Official Umm al-Qura tables via `Intl ICU islamic-umalqura` and the `moment-hijri` library.',
      },
      {
        id: 'calendar-occasions-list',
        titleAr: 'كتب ومراجع المواسم الشرعية والأيام الفاضلة',
        titleEn: 'Classical Sources for Islamic Seasons & Sunnah Fasting Days',
        authorOrOrgAr: 'الصحيحان، السنن الأربعة، والحافظ ابن رجب الحنبلي',
        authorOrOrgEn: 'Sahihayn, The Four Sunan & Ibn Rajab al-Hanbali',
        detailAr: 'صحيح البخاري، صحيح مسلم، وكتاب «لطائف المعارف فيما لمواسم العام من الوظائف» للحافظ ابن رجب الحنبلي.',
        detailEn: 'Sahihayn and Lata\'if al-Ma\'arif by Hafiz Ibn Rajab al-Hanbali.',
      },
    ],
  },
  {
    id: 'calculators',
    titleAr: 'الحاسبة الشرعية',
    titleEn: 'Islamic Calculators',
    subtitleAr: 'أمهات كتب الفرائض والمواريث، الفقه المقارن، قرارات المجامع الفقهية، والمقادير الشرعية',
    subtitleEn: 'Classical Al-Fara\'id treatises, comparative Fiqh volumes & Fiqh council resolutions',
    iconName: 'Scale',
    items: [
      {
        id: 'calc-mawarith',
        titleAr: 'مراجع علم الفرائض والمواريث الشرعية',
        titleEn: 'Authoritative References on Islamic Inheritance (Al-Fara\'id)',
        authorOrOrgAr: 'القرآن الكريم، الرحبي، الشنشوري، ابن قدامة، والشيخ ابن عثيمين',
        authorOrOrgEn: 'The Noble Qur\'an, Al-Rahabi, Al-Shanshuri, Ibn Qudamah & Ibn \'Uthaymeen',
        detailAr: 'القرآن الكريم (سورة النساء: الآيات 11، 12، 176)، «الرحبية» للإمام الرحبي، «المغني» لابن قدامة، و«تسهيل الفرائض» لابن عثيمين.',
        detailEn: 'Qur\'an (An-Nisa), Al-Rahabiyyah (Imam al-Rahabi), Al-Mughni (Kitab al-Fara\'id), and Tashil al-Fara\'id.',
      },
      {
        id: 'calc-zakat-fitr',
        titleAr: 'مصنفات الزكاة وزكاة الفطر والمقادير والأوزان الشرعية',
        titleEn: 'Treatises on Zakat, Zakat al-Fitr & Prophetic Weights',
        authorOrOrgAr: 'أبو عبيد القاسم بن سلام، المجامع الفقهية، ود. يوسف القرضاوي',
        authorOrOrgEn: 'Abu \'Ubayd al-Qasim ibn Sallam, Fiqh Academies & Dr. Yusuf al-Qaradawi',
        detailAr: 'كتاب «الأموال» لأبي عبيد، «فقه الزكاة» للدكتور يوسف القرضاوي، وقرارات مجمع الفقه الإسلامي الدولي في أنصبة الذهب والفضة والصاع النبوي.',
        detailEn: 'Kitab al-Amwal (Abu \'Ubayd), Fiqh al-Qaradawi, and International Islamic Fiqh Academy resolutions on Nisab and Sa\'.',
      },
    ],
  },
  {
    id: 'habit-tracker',
    titleAr: 'مربّي العبادات',
    titleEn: 'Habit Tracker',
    subtitleAr: 'دواوين السنة النبوية في فضائل الصلوات والسنن الرواتب وقيام الليل وصيام التطوع',
    subtitleEn: 'Hadith sources for obligatory prayers, 12 Rawatib, Qiyam & voluntary fasting',
    iconName: 'ListChecks',
    items: [
      {
        id: 'habit-fard-rawatib',
        titleAr: 'مراجع الصلوات الخمس والسنن الرواتب الـ ١٢ والضحى والوتر والقيام',
        titleEn: 'Hadith References for Daily Prayers, 12 Rawatib, Duha, Witr & Qiyam',
        authorOrOrgAr: 'الأئمة الستة، الإمام أحمد، والحافظ المنذري',
        authorOrOrgEn: 'The Six Hadith Compilers, Imam Ahmad & Al-Hafiz al-Mundhiri',
        detailAr: 'صحيح البخاري، صحيح مسلم (حديث أم حبيبة في السنن الرواتب)، السنن الأربعة، وكتاب «الترغيب والترهيب» للحافظ المنذري.',
        detailEn: 'Sahih al-Bukhari, Sahih Muslim (Umm Habibah\'s Hadith on the 12 Rawatib units), and Al-Targhib wa al-Tarhib.',
      },
    ],
  },
  {
    id: 'prophetic-seerah',
    titleAr: 'السيرة النبوية',
    titleEn: 'Prophetic Seerah',
    subtitleAr: 'كتب السيرة النبوية والمغازي، الشمائل المحمدية، دلائل النبوة، وموسوعات التاريخ والحديث',
    subtitleEn: 'Classical & modern Seerah compendia, Maghazi, Shama\'il, Dala\'il & Hadith works',
    iconName: 'Landmark',
    items: [
      {
        id: 'seerah-raheeq-hisham',
        titleAr: 'مصنفات السيرة النبوية والمغازي الأساسية',
        titleEn: 'Primary Classical & Modern Seerah Compendia',
        authorOrOrgAr: 'ابن هشام، ابن إسحاق، ابن قيم الجوزية، والشيخ صفي الرحمن المباركفوري',
        authorOrOrgEn: 'Ibn Hisham, Ibn Ishaq, Ibn al-Qayyim & Al-Mubarakpuri',
        detailAr: '«السيرة النبوية» لابن هشام عن ابن إسحاق، «الرحيق المختوم» للمباركفوري، و«زاد المعاد» لابن قيم الجوزية.',
        detailEn: 'Sirat Ibn Hisham, Al-Raheeq Al-Makhtum (Al-Mubarakpuri), and Zad al-Ma\'ad (Ibn al-Qayyim).',
      },
      {
        id: 'seerah-history-dalail',
        titleAr: 'مجلدات التاريخ الإسلامي والشمائل ودلائل النبوة',
        titleEn: 'Islamic History, Shama\'il & Dala\'il al-Nubuwwah Volumes',
        authorOrOrgAr: 'الطبري، الترمذي، البيهقي، والقاضي عياض',
        authorOrOrgEn: 'Al-Tabari, Al-Tirmidhi, Al-Bayhaqi & Qadi \'Iyad',
        detailAr: '«البداية والنهاية» لابن كثير، «تاريخ الطبري»، «الشمائل المحمدية» للترمذي، «دلائل النبوة» للبيهقي، و«الشفا» للقاضي عياض.',
        detailEn: 'Al-Bidayah wa al-Nihayah (Ibn Kathir), Tarikh al-Tabari, Al-Shama\'il (Al-Tirmidhi), and Dala\'il al-Nubuwwah (Al-Bayhaqi).',
      },
    ],
  },
  {
    id: 'divine-miracles',
    titleAr: 'المعجزات الإلهية',
    titleEn: 'Divine Miracles',
    subtitleAr: 'كتب الإعجاز البياني والتفسير والحديث، والمؤلفات والوكالات والدراسات العلمية الموثقة',
    subtitleEn: 'Classical I\'jaz treatises, Tafsir/Hadith works & peer-reviewed scientific institutions',
    iconName: 'Star',
    items: [
      {
        id: 'miracles-contemporary-scholars',
        titleAr: 'المؤلفات الفكرية والعلمية الإسلامية المعاصرة',
        titleEn: 'Contemporary Books on Faith, Qur\'anic Inimitability & Science',
        authorOrOrgAr: 'محمد عبد الله دراز، زغلول النجار، وموريس بوكاي',
        authorOrOrgEn: 'M. A. Draz, Zaghloul El-Naggar & Maurice Bucaille',
        detailAr: '«النبأ العظيم» للدكتور محمد عبد الله دراز، موسوعات «الإعجاز العلمي في القرآن والسنة» للدكتور زغلول النجار، وكتاب *La Bible, le Coran et la Science* لموريس بوكاي.',
        detailEn: 'Al-Naba\' al-\'Azim (M. A. Draz), Zaghloul El-Naggar\'s scientific exegesis volumes, and Maurice Bucaille.',
      },
      {
        id: 'miracles-cosmic-science',
        titleAr: 'الوكالات والمراجع الفيزيائية والفلكية والجيولوجية',
        titleEn: 'Cosmological, Astrophysical & Geological Literature',
        authorOrOrgAr: 'NASA، USGS، معهد ماكس بلانك، و Frank Press',
        authorOrOrgEn: 'NASA, USGS, Max Planck Institute & Frank Press',
        detailAr: 'تقارير وأرصاد وكالة `NASA`، منشورات هيئة المسح الجيولوجي `USGS`، كتاب *Earth* للبروفيسور Frank Press، وأبحاث نشأة الكون.',
        detailEn: 'NASA observational datasets, USGS publications, Max Planck Institute studies, and Frank Press\'s *Earth*.',
      },
    ],
  },
  {
    id: 'asmaul-husna',
    titleAr: 'أسماء الله الحسنى',
    titleEn: 'The 99 Names of Allah',
    subtitleAr: 'القرآن الكريم، الصحيحان والسنن، وكتب ومجلدات شرح أسماء الله الحسنى',
    subtitleEn: 'The Noble Qur\'an, Hadith books & classical/modern Divine Names commentaries',
    iconName: 'Award',
    items: [
      {
        id: 'asma-quran-sunnah',
        titleAr: 'المصادر النصية للأسماء الـ ٩٩ في القرآن والسنة',
        titleEn: 'Scriptural Sources for the 99 Names of Allah in Qur\'an and Sunnah',
        authorOrOrgAr: 'القرآن الكريم، صحيح البخاري، صحيح مسلم، وجامع الترمذي',
        authorOrOrgEn: 'The Noble Qur\'an, Sahih al-Bukhari, Sahih Muslim & Jami\' al-Tirmidhi',
        detailAr: 'القرآن الكريم، صحيح البخاري (كتاب التوحيد)، صحيح مسلم، وجامع الترمذي (رواية الوليد بن مسلم وأبي هريرة رضي الله عنه في تحديد الأسماء).',
        detailEn: 'The Noble Qur\'an, Sahih al-Bukhari (Kitab al-Tawhid), Sahih Muslim, and Jami\' al-Tirmidhi.',
      },
      {
        id: 'asma-scholars',
        titleAr: 'كتب ومجلدات شرح أسماء الله الحسنى',
        titleEn: 'Classical & Contemporary Divine Names Volumes',
        authorOrOrgAr: 'الخطابي، الغزالي، ابن قيم الجوزية، والشيخ عبد الرزاق البدر',
        authorOrOrgEn: 'Al-Khattabi, Al-Ghazali, Ibn al-Qayyim & \'Abd al-Razzaq al-Badr',
        detailAr: '«شأن الدعاء» للخطابي، «المقصد الأسنى» للغزالي، «بدائع الفوائد» لابن قيم الجوزية، و«فقه الأسماء الحسنى» للدكتور عبد الرزاق البدر.',
        detailEn: 'Sha\'n al-Du\'a (Al-Khattabi), Al-Maqsad al-Asna (Al-Ghazali), Bada\'i\' al-Fawa\'id (Ibn al-Qayyim), and Fiqh al-Asma\' al-Husna (Al-Badr).',
      },
    ],
  },
  {
    id: 'ten-promised',
    titleAr: 'العشرة المبشرون بالجنة',
    titleEn: 'The Ten Promised Paradise',
    subtitleAr: 'دواوين الحديث في الفضائل والمناقب، وموسوعات التراجم والطبقات والتاريخ',
    subtitleEn: 'Hadith virtues compilations & classical biographical/historical encyclopedias',
    iconName: 'Users',
    items: [
      {
        id: 'ten-promised-hadith',
        titleAr: 'مصادر أحاديث البشارة بالجنة والمناقب',
        titleEn: 'Hadith Collections Documenting the Glad Tidings & Virtues',
        authorOrOrgAr: 'الترمذي، أبو داود، أحمد، البخاري، ومسلم',
        authorOrOrgEn: 'Al-Tirmidhi, Abu Dawud, Ahmad, Bukhari & Muslim',
        detailAr: 'جامع الترمذي (كتاب المناقب)، سنن أبي داود، مسند الإمام أحمد، صحيح البخاري، وصحيح مسلم (كتاب فضائل الصحابة).',
        detailEn: 'Jami\' al-Tirmidhi (Kitab al-Manaqib), Sunan Abi Dawud, Musnad Ahmad, Sahih al-Bukhari, and Sahih Muslim.',
      },
      {
        id: 'ten-promised-biographies',
        titleAr: 'موسوعات ومجلدات التراجم والطبقات والتاريخ',
        titleEn: 'Classical Biographical & Historical Encyclopedias',
        authorOrOrgAr: 'الذهبي، ابن حجر العسقلاني، ابن الأثير، وابن عبد البر',
        authorOrOrgEn: 'Al-Dhahabi, Ibn Hajar al-\'Asqalani, Ibn al-Athir & Ibn \'Abd al-Barr',
        detailAr: '«سير أعلام النبلاء» للذهبي، «الإصابة في تمييز الصحابة» لابن حجر، «أسد الغابة» لابن الأثير، و«الاستيعاب» لابن عبد البر.',
        detailEn: 'Siyar A\'lam al-Nubala\' (Al-Dhahabi), Al-Isabah (Ibn Hajar), Usd al-Ghabah (Ibn al-Athir), and Al-Isti\'ab (Ibn \'Abd al-Barr).',
      },
    ],
  },
  {
    id: 'wisdom',
    titleAr: 'الحكم والمواعظ',
    titleEn: 'Islamic Wisdoms',
    subtitleAr: 'مصنفات الزهد والرقائق والتزكية والآداب المأثورة عن الصحابة والسلف والعلماء',
    subtitleEn: 'Classical books of Zuhd, spiritual refinement, manners & scholarly aphorisms',
    iconName: 'Quote',
    items: [
      {
        id: 'wisdom-companions-scholars',
        titleAr: 'مؤلفات الزهد والرقائق والحِكم المأثورة',
        titleEn: 'Classical Treatises of Zuhd, Ethics & Wisdoms',
        authorOrOrgAr: 'ابن المبارك، الإمام أحمد، أبو نعيم الأصبهاني، وابن الجوزي',
        authorOrOrgEn: 'Ibn al-Mubarak, Imam Ahmad, Abu Nu\'aym & Ibn al-Jawzi',
        detailAr: '«الزهد والرقائق» لابن المبارك، «حلية الأولياء» لأبي نعيم الأصبهاني، «صفة الصفوة» لابن الجوزي، و«مجموع الفتاوى» لشيخ الإسلام ابن تيمية.',
        detailEn: 'Al-Zuhd wa al-Raqa\'iq (Ibn al-Mubarak), Hilyat al-Awliya\' (Abu Nu\'aym), Sifat al-Safwah (Ibn al-Jawzi), and Majmu\' al-Fatawa.',
      },
    ],
  },
  {
    id: 'hajj-umrah',
    titleAr: 'الحج والعمرة',
    titleEn: 'Hajj & Umrah',
    subtitleAr: 'دواوين الحديث، كتب المناسك والفقه، والمخططات الهندسية الرسمية للحرمين والمشاعر',
    subtitleEn: 'Hadith & Fiqh pilgrimage books plus official architectural references for Haram & Mashair',
    iconName: 'MapPin',
    items: [
      {
        id: 'hajj-quran-sunnah',
        titleAr: 'مصادر القرآن والسنة والفقه في مناسك الحج والعمرة',
        titleEn: 'Qur\'anic, Hadith & Fiqh Volumes on Hajj & Umrah',
        authorOrOrgAr: 'القرآن الكريم، مسلم، البخاري، ابن قدامة، والشيخ ابن باز',
        authorOrOrgEn: 'Qur\'an, Muslim, Bukhari, Ibn Qudamah & Ibn Baz',
        detailAr: 'القرآن الكريم، صحيح مسلم (حديث جابر رضي الله عنه في صفة حجة النبي ﷺ)، صحيح البخاري، «المغني» لابن قدامة، و«التحقيق والإيضاح» للشيخ ابن باز.',
        detailEn: 'The Noble Qur\'an, Sahih Muslim (Jabir\'s Hadith), Sahih al-Bukhari, Al-Mughni, and Al-Tahqiq wa al-Idah (Ibn Baz).',
      },
      {
        id: 'hajj-3d-engineering',
        titleAr: 'المراجع الهندسية والمكانية للمسجد الحرام والمشاعر المقدسة',
        titleEn: 'Architectural & Geographic References for Masjid al-Haram & Mashair',
        authorOrOrgAr: 'الرئاسة العامة لشؤون المسجد الحرام والمسجد النبوي وبيانات المشاعر (Three.js)',
        authorOrOrgEn: 'General Presidency of Haramain Architectural Records & Three.js',
        detailAr: 'المخططات المعلنة وأرقام الأبواب الرسمية للرئاسة العامة لشؤون المسجد الحرام والمسجد النبوي وخرائط المشاعر في منى وعرفات ومزدلفة (masjidHaram3DData و hajj3DTourData).',
        detailEn: 'Official Haramain Presidency layouts and gate indices alongside Mina, Arafah, and Muzdalifah spatial layouts via Three.js.',
      },
    ],
  },
  {
    id: 'islamic-sites',
    titleAr: 'مواقع إسلامية',
    titleEn: 'Islamic Sites',
    subtitleAr: 'موسوعات التاريخ الإسلامي، أرشيف ويكيبيديا التاريخي، ودليل المنصات العلمية الـ 25',
    subtitleEn: 'Classical Islamic chronicles, Wikimedia archive & 25 vetted Islamic knowledge portals',
    iconName: 'Globe',
    items: [
      {
        id: 'history-islamic-bundled',
        titleAr: 'مصنفات ومجلدات التاريخ الإسلامي للأحداث المدمجة',
        titleEn: 'Classical Islamic History Chronicles Cited in Bundled Events',
        authorOrOrgAr: 'الطبري، ابن كثير، ابن الأثير، الذهبي، والحافظ ابن حجر',
        authorOrOrgEn: 'Al-Tabari, Ibn Kathir, Ibn al-Athir, Al-Dhahabi & Ibn Hajar',
        detailAr: '«تاريخ الرسل والملوك» للطبري، «البداية والنهاية» لابن كثير، «الكامل في التاريخ» لابن الأثير، «سير أعلام النبلاء» للذهبي، و«فتح الباري» لابن حجر.',
        detailEn: "Tarikh al-Tabari, Al-Bidayah wa al-Nihayah, Al-Kamil fi al-Tarikh, Siyar A'lam al-Nubala', and Fath al-Bari.",
      },
      {
        id: 'islamic-sites-25',
        titleAr: 'قائمة المواقع والمنصات العلمية الإسلامية الـ ٢٥ المعتمدة',
        titleEn: 'Directory of 25 Authoritative Islamic Knowledge Portals',
        authorOrOrgAr: 'مجامع ومؤسسات وهيئات علمية وإسلامية عالمية موثوقة',
        authorOrOrgEn: 'Recognized International Qur\'anic, Hadith & Scholarly Institutions',
        detailAr: '1) مجمع الملك فهد لطباعة المصحف الشريف، 2) جامع خادم الحرمين للسنة، 3) Quran.com، 4) Sunnah.com، 5) آيات بجامعة الملك سعود، 6) الدرر السنية، 7) المكتبة الشاملة، 8) الإسلام سؤال وجواب، 9) مركز تفسير، 10) تدبر، 11) موسوعة الأحاديث، 12) مؤسسة ابن باز، 13) مؤسسة ابن عثيمين، 14) قصة الإسلام، 15) الكلم الطيب، 16) صيد الفوائد، 17) الباحث الحديثي، 18) الألوكة، 19) نداء الإيمان، 20) المجلس الأوروبي للإفتاء، 21) تنزيل، 22) سورة قرآن، 23) موسوعة القرآن، 24) نبي الرحمة، 25) المكتبة الصوتية.',
        detailEn: 'King Fahd Complex, Sunnah.sa, Quran.com, Sunnah.com, KSU Ayat, Dorar.net, Shamela.ws, IslamQA, Tafsir.net, Tadabbur, HadeethEnc, BinBaz, BinOthaymeen, IslamStory, KalemTayeb, Saaid, Hdith, Alukah, Al-Eman, E-CFR, Tanzil, SurahQuran, QuranEnc, Rasoulallah, and MP3Quran.',
      },
    ],
  },
];
