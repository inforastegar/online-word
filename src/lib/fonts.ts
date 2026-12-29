import type { CustomFontRecord, FontCatalogItem } from '@/types/document';
import { withBasePath } from '@/lib/assetPath';

export const WEIGHT_LABELS: Record<number, string> = {
  100: 'نازک (Thin - 100)',
  200: 'خیلی سبک (ExtraLight - 200)',
  300: 'سبک (Light - 300)',
  400: 'معمولی (Regular - 400)',
  500: 'متوسط (Medium - 500)',
  600: 'نیمه‌ضخیم (SemiBold - 600)',
  700: 'ضخیم (Bold - 700)',
  800: 'خیلی ضخیم (ExtraBold - 800)',
  900: 'سیاه (Black - 900)',
};

/**
 * Only REAL weight files that physically exist in /public/fonts/ are declared here.
 * All bundled fonts are 100% open-licensed (SIL OFL 1.1 or Apache 2.0) and served locally.
 * Proprietary/commercial fonts (e.g. B Nazanin, B Titr, Calibri, Arial) are supported via
 * system installation, user local font upload (TTF/OTF/WOFF/WOFF2), or metric-compatible local equivalents.
 */
export const FONT_CATALOG: FontCatalogItem[] = [
  // === Local Open-Source Persian Fonts ===
  {
    id: 'vazirmatn',
    family: 'Vazirmatn',
    displayNameFa: 'وزیرمتن (Vazirmatn)',
    displayNameEn: 'Vazirmatn',
    category: 'persian',
    license: 'SIL OFL 1.1 (محلی)',
    isLocalBundled: true,
    isPdfEmbeddable: true,
    pdfTtfPath: '/fonts/vazirmatn/Vazirmatn-400.ttf',
    weights: [
      { weight: 100, label: 'Thin', woff2Path: '/fonts/vazirmatn/Vazirmatn-100.woff2' },
      { weight: 200, label: 'ExtraLight', woff2Path: '/fonts/vazirmatn/Vazirmatn-200.woff2' },
      { weight: 300, label: 'Light', woff2Path: '/fonts/vazirmatn/Vazirmatn-300.woff2' },
      { weight: 400, label: 'Regular', woff2Path: '/fonts/vazirmatn/Vazirmatn-400.woff2', ttfPath: '/fonts/vazirmatn/Vazirmatn-400.ttf' },
      { weight: 500, label: 'Medium', woff2Path: '/fonts/vazirmatn/Vazirmatn-500.woff2' },
      { weight: 600, label: 'SemiBold', woff2Path: '/fonts/vazirmatn/Vazirmatn-600.woff2' },
      { weight: 700, label: 'Bold', woff2Path: '/fonts/vazirmatn/Vazirmatn-700.woff2', ttfPath: '/fonts/vazirmatn/Vazirmatn-700.ttf' },
      { weight: 800, label: 'ExtraBold', woff2Path: '/fonts/vazirmatn/Vazirmatn-800.woff2' },
      { weight: 900, label: 'Black', woff2Path: '/fonts/vazirmatn/Vazirmatn-900.woff2' },
    ],
    sampleText: 'بسمه‌تعالی — نمونه متن رسمی فارسی ۱۲۳۴۵۶۷۸۹۰',
  },
  {
    id: 'noto-naskh-arabic',
    family: 'Noto Naskh Arabic',
    displayNameFa: 'نسخ رسمی (Noto Naskh)',
    displayNameEn: 'Noto Naskh Arabic',
    category: 'persian',
    license: 'SIL OFL 1.1 (محلی)',
    isLocalBundled: true,
    isPdfEmbeddable: false,
    weights: [
      { weight: 400, label: 'Regular', woff2Path: '/fonts/noto-naskh-arabic/noto-naskh-arabic-400.woff2' },
      { weight: 500, label: 'Medium', woff2Path: '/fonts/noto-naskh-arabic/noto-naskh-arabic-500.woff2' },
      { weight: 600, label: 'SemiBold', woff2Path: '/fonts/noto-naskh-arabic/noto-naskh-arabic-600.woff2' },
      { weight: 700, label: 'Bold', woff2Path: '/fonts/noto-naskh-arabic/noto-naskh-arabic-700.woff2' },
    ],
    sampleText: 'متن رسمی و اداری به سبک نسخ کلاسیک فارسی',
  },
  {
    id: 'amiri',
    family: 'Amiri',
    displayNameFa: 'امیری کتابی (Amiri)',
    displayNameEn: 'Amiri',
    category: 'persian',
    license: 'SIL OFL 1.1 (محلی)',
    isLocalBundled: true,
    isPdfEmbeddable: false,
    weights: [
      { weight: 400, label: 'Regular', woff2Path: '/fonts/amiri/amiri-arabic-400.woff2' },
      { weight: 700, label: 'Bold', woff2Path: '/fonts/amiri/amiri-arabic-700.woff2' },
    ],
    sampleText: 'حروف‌چینی کتابی و دانشگاهی فارسی — ۱۴۰۵',
  },
  {
    id: 'sahel',
    family: 'Sahel',
    displayNameFa: 'ساحل (Sahel)',
    displayNameEn: 'Sahel',
    category: 'persian',
    license: 'SIL OFL 1.1 (محلی)',
    isLocalBundled: true,
    isPdfEmbeddable: true,
    pdfTtfPath: '/fonts/sahel/Sahel-400.ttf',
    weights: [
      { weight: 300, label: 'Light', woff2Path: '/fonts/sahel/Sahel-300.woff2' },
      { weight: 400, label: 'Regular', woff2Path: '/fonts/sahel/Sahel-400.woff2', ttfPath: '/fonts/sahel/Sahel-400.ttf' },
      { weight: 600, label: 'SemiBold', woff2Path: '/fonts/sahel/Sahel-600.woff2' },
      { weight: 700, label: 'Bold', woff2Path: '/fonts/sahel/Sahel-700.woff2', ttfPath: '/fonts/sahel/Sahel-700.ttf' },
      { weight: 900, label: 'Black', woff2Path: '/fonts/sahel/Sahel-900.woff2' },
    ],
    sampleText: 'فونت مدرن و خوانای ساحل برای گزارش‌ها',
  },
  {
    id: 'shabnam',
    family: 'Shabnam',
    displayNameFa: 'شبنم (Shabnam)',
    displayNameEn: 'Shabnam',
    category: 'persian',
    license: 'SIL OFL 1.1 (محلی)',
    isLocalBundled: true,
    isPdfEmbeddable: true,
    pdfTtfPath: '/fonts/shabnam/Shabnam-400.ttf',
    weights: [
      { weight: 100, label: 'Thin', woff2Path: '/fonts/shabnam/Shabnam-100.woff2' },
      { weight: 300, label: 'Light', woff2Path: '/fonts/shabnam/Shabnam-300.woff2' },
      { weight: 400, label: 'Regular', woff2Path: '/fonts/shabnam/Shabnam-400.woff2', ttfPath: '/fonts/shabnam/Shabnam-400.ttf' },
      { weight: 500, label: 'Medium', woff2Path: '/fonts/shabnam/Shabnam-500.woff2' },
      { weight: 700, label: 'Bold', woff2Path: '/fonts/shabnam/Shabnam-700.woff2', ttfPath: '/fonts/shabnam/Shabnam-700.ttf' },
    ],
    sampleText: 'فونت شبنم — مناسب اسناد و مکاتبات روزمره',
  },
  {
    id: 'samim',
    family: 'Samim',
    displayNameFa: 'صمیم (Samim)',
    displayNameEn: 'Samim',
    category: 'persian',
    license: 'SIL OFL 1.1 (محلی)',
    isLocalBundled: true,
    isPdfEmbeddable: true,
    pdfTtfPath: '/fonts/samim/Samim-400.ttf',
    weights: [
      { weight: 400, label: 'Regular', woff2Path: '/fonts/samim/Samim-400.woff2', ttfPath: '/fonts/samim/Samim-400.ttf' },
      { weight: 500, label: 'Medium', woff2Path: '/fonts/samim/Samim-500.woff2' },
      { weight: 700, label: 'Bold', woff2Path: '/fonts/samim/Samim-700.woff2', ttfPath: '/fonts/samim/Samim-700.ttf' },
    ],
    sampleText: 'فونت صمیم — ظاهر نرم و خوانا در پاراگراف‌ها',
  },
  {
    id: 'lalezar',
    family: 'Lalezar',
    displayNameFa: 'لاله‌زار تیتر (Lalezar)',
    displayNameEn: 'Lalezar',
    category: 'persian',
    license: 'SIL OFL 1.1 (محلی)',
    isLocalBundled: true,
    isPdfEmbeddable: false,
    weights: [
      { weight: 400, label: 'Regular', woff2Path: '/fonts/lalezar/lalezar-arabic-400.woff2' },
    ],
    sampleText: 'عنوان و تیترهای شاخص اسناد فارسی',
  },

  // === Classic Administrative Persian Fonts (System / User-Upload + Open-Source Fallback) ===
  {
    id: 'b-nazanin',
    family: 'B Nazanin',
    displayNameFa: 'بی نازنین (B Nazanin)',
    displayNameEn: 'B Nazanin',
    category: 'classic-alias',
    license: 'سیستمی یا آپلود کاربر (جایگزین محلی: Noto Naskh Arabic)',
    isLocalBundled: false,
    isPdfEmbeddable: false,
    fallbackFamily: 'Noto Naskh Arabic',
    aliasNote: 'در صورت نصب روی سیستم یا آپلود فایل TTF توسط کاربر، عیناً نمایش داده می‌شود؛ در غیر این صورت با فونت محلی Noto Naskh Arabic نمایش داده و در DOCX با نام B Nazanin ثبت می‌شود.',
    weights: [
      { weight: 400, label: 'Regular' },
      { weight: 700, label: 'Bold' },
    ],
    sampleText: 'بسمه‌تعالی — نامه رسمی اداری با فونت بی نازنین',
  },
  {
    id: 'b-titr',
    family: 'B Titr',
    displayNameFa: 'بی تیتر (B Titr)',
    displayNameEn: 'B Titr',
    category: 'classic-alias',
    license: 'سیستمی یا آپلود کاربر (جایگزین محلی: Lalezar / Vazirmatn)',
    isLocalBundled: false,
    isPdfEmbeddable: false,
    fallbackFamily: 'Lalezar',
    aliasNote: 'در خروجی DOCX به‌عنوان B Titr (Complex Script) ذخیره می‌شود؛ برای نمایش دقیق روی مک می‌توانید فایل TTF آن را در مدیریت فونت بارگذاری کنید.',
    weights: [{ weight: 700, label: 'Bold' }],
    sampleText: 'عنوان رسمی سند با بی تیتر',
  },
  {
    id: 'b-zar',
    family: 'B Zar',
    displayNameFa: 'بی زر (B Zar)',
    displayNameEn: 'B Zar',
    category: 'classic-alias',
    license: 'سیستمی یا آپلود کاربر (جایگزین محلی: Amiri)',
    isLocalBundled: false,
    isPdfEmbeddable: false,
    fallbackFamily: 'Amiri',
    aliasNote: 'در صورت نصب یا آپلود کاربر به‌صورت مستقیم و در غیر این صورت با Amiri نمایش داده می‌شود.',
    weights: [
      { weight: 400, label: 'Regular' },
      { weight: 700, label: 'Bold' },
    ],
    sampleText: 'متن کتابی و پایان‌نامه با بی زر',
  },
  {
    id: 'b-mitra',
    family: 'B Mitra',
    displayNameFa: 'بی میترا (B Mitra)',
    displayNameEn: 'B Mitra',
    category: 'classic-alias',
    license: 'سیستمی یا آپلود کاربر (جایگزین محلی: Noto Naskh Arabic)',
    isLocalBundled: false,
    isPdfEmbeddable: false,
    fallbackFamily: 'Noto Naskh Arabic',
    weights: [
      { weight: 400, label: 'Regular' },
      { weight: 700, label: 'Bold' },
    ],
    sampleText: 'متن اداری فارسی با فونت بی میترا',
  },
  {
    id: 'b-lotus',
    family: 'B Lotus',
    displayNameFa: 'بی لوتوس (B Lotus)',
    displayNameEn: 'B Lotus',
    category: 'classic-alias',
    license: 'سیستمی یا آپلود کاربر (جایگزین محلی: Amiri)',
    isLocalBundled: false,
    isPdfEmbeddable: false,
    fallbackFamily: 'Amiri',
    weights: [
      { weight: 400, label: 'Regular' },
      { weight: 700, label: 'Bold' },
    ],
    sampleText: 'متن فارسی با بی لوتوس',
  },
  {
    id: 'b-yekan',
    family: 'B Yekan',
    displayNameFa: 'بی یکان (B Yekan)',
    displayNameEn: 'B Yekan',
    category: 'classic-alias',
    license: 'سیستمی یا آپلود کاربر (جایگزین محلی: Vazirmatn)',
    isLocalBundled: false,
    isPdfEmbeddable: false,
    fallbackFamily: 'Vazirmatn',
    weights: [{ weight: 400, label: 'Regular' }],
    sampleText: 'متن مدرن فارسی با بی یکان',
  },
  {
    id: 'b-roya',
    family: 'B Roya',
    displayNameFa: 'بی رویا (B Roya)',
    displayNameEn: 'B Roya',
    category: 'classic-alias',
    license: 'سیستمی یا آپلود کاربر (جایگزین محلی: Sahel)',
    isLocalBundled: false,
    isPdfEmbeddable: false,
    fallbackFamily: 'Sahel',
    weights: [
      { weight: 400, label: 'Regular' },
      { weight: 700, label: 'Bold' },
    ],
    sampleText: 'متن فارسی با بی رویا',
  },
  {
    id: 'b-koodak',
    family: 'B Koodak',
    displayNameFa: 'بی کودک (B Koodak)',
    displayNameEn: 'B Koodak',
    category: 'classic-alias',
    license: 'سیستمی یا آپلود کاربر (جایگزین محلی: Samim)',
    isLocalBundled: false,
    isPdfEmbeddable: false,
    fallbackFamily: 'Samim',
    weights: [{ weight: 700, label: 'Bold' }],
    sampleText: 'تیترهای دوستانه با بی کودک',
  },
  {
    id: 'b-homa',
    family: 'B Homa',
    displayNameFa: 'بی هما (B Homa)',
    displayNameEn: 'B Homa',
    category: 'classic-alias',
    license: 'سیستمی یا آپلود کاربر (جایگزین محلی: Shabnam)',
    isLocalBundled: false,
    isPdfEmbeddable: false,
    fallbackFamily: 'Shabnam',
    weights: [{ weight: 400, label: 'Regular' }],
    sampleText: 'فونت فارسی بی هما',
  },

  // === Local Open-Source English / Metric-Compatible Office Fonts ===
  {
    id: 'carlito',
    family: 'Calibri',
    displayNameFa: 'Calibri (معادل محلی Carlito)',
    displayNameEn: 'Calibri / Carlito',
    category: 'english',
    license: 'SIL OFL 1.1 (معادل متریک محلی Carlito)',
    isLocalBundled: true,
    isPdfEmbeddable: false,
    fallbackFamily: 'Carlito',
    weights: [
      { weight: 400, label: 'Regular', woff2Path: '/fonts/carlito/carlito-400.woff2' },
      { weight: 400, label: 'Italic', style: 'italic', woff2Path: '/fonts/carlito/carlito-400-italic.woff2' },
      { weight: 700, label: 'Bold', woff2Path: '/fonts/carlito/carlito-700.woff2' },
      { weight: 700, label: 'Bold Italic', style: 'italic', woff2Path: '/fonts/carlito/carlito-700-italic.woff2' },
    ],
    sampleText: 'The quick brown fox jumps over the lazy dog 12345',
  },
  {
    id: 'arimo',
    family: 'Arial',
    displayNameFa: 'Arial (معادل محلی Arimo)',
    displayNameEn: 'Arial / Arimo',
    category: 'english',
    license: 'Apache 2.0 (معادل متریک محلی Arimo)',
    isLocalBundled: true,
    isPdfEmbeddable: false,
    fallbackFamily: 'Arimo',
    weights: [
      { weight: 400, label: 'Regular', woff2Path: '/fonts/arimo/arimo-400.woff2' },
      { weight: 400, label: 'Italic', style: 'italic', woff2Path: '/fonts/arimo/arimo-400-italic.woff2' },
      { weight: 600, label: 'SemiBold', woff2Path: '/fonts/arimo/arimo-600.woff2' },
      { weight: 700, label: 'Bold', woff2Path: '/fonts/arimo/arimo-700.woff2' },
      { weight: 700, label: 'Bold Italic', style: 'italic', woff2Path: '/fonts/arimo/arimo-700-italic.woff2' },
    ],
    sampleText: 'Standard Arial metric-compatible typography',
  },
  {
    id: 'tinos',
    family: 'Times New Roman',
    displayNameFa: 'Times New Roman (معادل محلی Tinos)',
    displayNameEn: 'Times New Roman / Tinos',
    category: 'english',
    license: 'Apache 2.0 (معادل متریک محلی Tinos)',
    isLocalBundled: true,
    isPdfEmbeddable: false,
    fallbackFamily: 'Tinos',
    weights: [
      { weight: 400, label: 'Regular', woff2Path: '/fonts/tinos/tinos-400.woff2' },
      { weight: 400, label: 'Italic', style: 'italic', woff2Path: '/fonts/tinos/tinos-400-italic.woff2' },
      { weight: 700, label: 'Bold', woff2Path: '/fonts/tinos/tinos-700.woff2' },
      { weight: 700, label: 'Bold Italic', style: 'italic', woff2Path: '/fonts/tinos/tinos-700-italic.woff2' },
    ],
    sampleText: 'Classic serif academic document styling',
  },
  {
    id: 'caladea',
    family: 'Cambria',
    displayNameFa: 'Cambria (معادل محلی Caladea)',
    displayNameEn: 'Cambria / Caladea',
    category: 'english',
    license: 'Apache 2.0 (معادل متریک محلی Caladea)',
    isLocalBundled: true,
    isPdfEmbeddable: false,
    fallbackFamily: 'Caladea',
    weights: [
      { weight: 400, label: 'Regular', woff2Path: '/fonts/caladea/caladea-400.woff2' },
      { weight: 400, label: 'Italic', style: 'italic', woff2Path: '/fonts/caladea/caladea-400-italic.woff2' },
      { weight: 700, label: 'Bold', woff2Path: '/fonts/caladea/caladea-700.woff2' },
      { weight: 700, label: 'Bold Italic', style: 'italic', woff2Path: '/fonts/caladea/caladea-700-italic.woff2' },
    ],
    sampleText: 'Cambria-compatible serif headings and body',
  },
  {
    id: 'cousine',
    family: 'Courier New',
    displayNameFa: 'Courier New (معادل محلی Cousine)',
    displayNameEn: 'Courier New / Cousine',
    category: 'english',
    license: 'Apache 2.0 (معادل متریک محلی Cousine)',
    isLocalBundled: true,
    isPdfEmbeddable: false,
    fallbackFamily: 'Cousine',
    weights: [
      { weight: 400, label: 'Regular', woff2Path: '/fonts/cousine/cousine-400.woff2' },
      { weight: 700, label: 'Bold', woff2Path: '/fonts/cousine/cousine-700.woff2' },
    ],
    sampleText: 'Monospace code & technical reports 012345',
  },
  {
    id: 'inter',
    family: 'Inter',
    displayNameFa: 'Inter',
    displayNameEn: 'Inter',
    category: 'english',
    license: 'SIL OFL 1.1 (محلی)',
    isLocalBundled: true,
    isPdfEmbeddable: false,
    weights: [
      { weight: 300, label: 'Light', woff2Path: '/fonts/inter/inter-300.woff2' },
      { weight: 400, label: 'Regular', woff2Path: '/fonts/inter/inter-400.woff2' },
      { weight: 500, label: 'Medium', woff2Path: '/fonts/inter/inter-500.woff2' },
      { weight: 600, label: 'SemiBold', woff2Path: '/fonts/inter/inter-600.woff2' },
      { weight: 700, label: 'Bold', woff2Path: '/fonts/inter/inter-700.woff2' },
    ],
    sampleText: 'Clean modern sans-serif English interface font',
  },
  {
    id: 'roboto',
    family: 'Roboto',
    displayNameFa: 'Roboto',
    displayNameEn: 'Roboto',
    category: 'english',
    license: 'Apache 2.0 (محلی)',
    isLocalBundled: true,
    isPdfEmbeddable: false,
    weights: [
      { weight: 300, label: 'Light', woff2Path: '/fonts/roboto/roboto-300.woff2' },
      { weight: 400, label: 'Regular', woff2Path: '/fonts/roboto/roboto-400.woff2' },
      { weight: 400, label: 'Italic', style: 'italic', woff2Path: '/fonts/roboto/roboto-400-italic.woff2' },
      { weight: 500, label: 'Medium', woff2Path: '/fonts/roboto/roboto-500.woff2' },
      { weight: 700, label: 'Bold', woff2Path: '/fonts/roboto/roboto-700.woff2' },
      { weight: 700, label: 'Bold Italic', style: 'italic', woff2Path: '/fonts/roboto/roboto-700-italic.woff2' },
    ],
    sampleText: 'Roboto clean neo-grotesque typography',
  },
  {
    id: 'open-sans',
    family: 'Open Sans',
    displayNameFa: 'Open Sans',
    displayNameEn: 'Open Sans',
    category: 'english',
    license: 'SIL OFL 1.1 (محلی)',
    isLocalBundled: true,
    isPdfEmbeddable: false,
    weights: [
      { weight: 400, label: 'Regular', woff2Path: '/fonts/open-sans/open-sans-400.woff2' },
      { weight: 400, label: 'Italic', style: 'italic', woff2Path: '/fonts/open-sans/open-sans-400-italic.woff2' },
      { weight: 600, label: 'SemiBold', woff2Path: '/fonts/open-sans/open-sans-600.woff2' },
      { weight: 700, label: 'Bold', woff2Path: '/fonts/open-sans/open-sans-700.woff2' },
    ],
    sampleText: 'Open Sans legible body text',
  },
  {
    id: 'lato',
    family: 'Lato',
    displayNameFa: 'Lato',
    displayNameEn: 'Lato',
    category: 'english',
    license: 'SIL OFL 1.1 (محلی)',
    isLocalBundled: true,
    isPdfEmbeddable: false,
    weights: [
      { weight: 300, label: 'Light', woff2Path: '/fonts/lato/lato-300.woff2' },
      { weight: 400, label: 'Regular', woff2Path: '/fonts/lato/lato-400.woff2' },
      { weight: 400, label: 'Italic', style: 'italic', woff2Path: '/fonts/lato/lato-400-italic.woff2' },
      { weight: 700, label: 'Bold', woff2Path: '/fonts/lato/lato-700.woff2' },
    ],
    sampleText: 'Lato humanist sans-serif',
  },
  {
    id: 'montserrat',
    family: 'Montserrat',
    displayNameFa: 'Montserrat',
    displayNameEn: 'Montserrat',
    category: 'english',
    license: 'SIL OFL 1.1 (محلی)',
    isLocalBundled: true,
    isPdfEmbeddable: false,
    weights: [
      { weight: 400, label: 'Regular', woff2Path: '/fonts/montserrat/montserrat-400.woff2' },
      { weight: 500, label: 'Medium', woff2Path: '/fonts/montserrat/montserrat-500.woff2' },
      { weight: 600, label: 'SemiBold', woff2Path: '/fonts/montserrat/montserrat-600.woff2' },
      { weight: 700, label: 'Bold', woff2Path: '/fonts/montserrat/montserrat-700.woff2' },
    ],
    sampleText: 'Montserrat geometric headings',
  },
];

const injectedFamilies = new Set<string>();

/**
 * Dynamically injects @font-face rules for a local bundled font family on demand,
 * preventing unnecessary initial download of all font families at startup.
 */
export function ensureFontLoaded(familyName: string): void {
  if (typeof document === 'undefined') return;
  const normalized = familyName.replace(/['"]/g, '').trim();
  if (!normalized || injectedFamilies.has(normalized)) return;

  const item = FONT_CATALOG.find(
    (f) =>
      f.family.toLowerCase() === normalized.toLowerCase() ||
      f.fallbackFamily?.toLowerCase() === normalized.toLowerCase()
  );
  if (!item) return;

  // If this is a classic alias, make sure its open-source local fallback is loaded too
  if (!item.isLocalBundled && item.fallbackFamily) {
    ensureFontLoaded(item.fallbackFamily);
    injectedFamilies.add(normalized);
    return;
  }

  const rules: string[] = [];
  for (const w of item.weights) {
    if (!w.woff2Path) continue;
    const targetFamilies = [item.family];
    if (item.fallbackFamily && item.fallbackFamily !== item.family) {
      targetFamilies.push(item.fallbackFamily);
    }
    for (const fam of targetFamilies) {
      rules.push(`@font-face {
  font-family: '${fam}';
  src: url('${withBasePath(w.woff2Path)}') format('woff2');
  font-weight: ${w.weight};
  font-style: ${w.style ?? 'normal'};
  font-display: swap;
}`);
    }
  }

  if (rules.length > 0) {
    const styleEl = document.createElement('style');
    styleEl.setAttribute('data-word-font', item.id);
    styleEl.textContent = rules.join('\n');
    document.head.appendChild(styleEl);
  }
  injectedFamilies.add(normalized);
  if (item.fallbackFamily) injectedFamilies.add(item.fallbackFamily);
}

/**
 * Loads a user-uploaded custom font (stored in IndexedDB) into the browser FontFaceSet
 */
export async function registerCustomFontInBrowser(font: CustomFontRecord): Promise<void> {
  if (typeof window === 'undefined' || typeof FontFace === 'undefined') return;
  const key = `custom::${font.id}`;
  if (injectedFamilies.has(key)) return;

  try {
    const binaryStr = atob(font.dataBase64);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i += 1) {
      bytes[i] = binaryStr.charCodeAt(i);
    }
    const face = new FontFace(font.family, bytes.buffer, {
      weight: String(font.weight),
      style: font.style,
      display: 'swap',
    });
    const loaded = await face.load();
    document.fonts.add(loaded);
    injectedFamilies.add(key);
  } catch (err) {
    console.warn('Failed to register custom font:', font.family, err);
  }
}

/**
 * Builds a bilingual CSS font-family stack honoring separate English & Persian defaults
 * plus metric-compatible local fallbacks for classic fonts.
 */
export function buildCssFontStack(
  primaryFamily: string,
  persianFallback: string = 'Vazirmatn',
  englishFallback: string = 'Calibri'
): string {
  const clean = primaryFamily.replace(/['"]/g, '').trim();
  const catalogEntry = FONT_CATALOG.find(
    (f) => f.family.toLowerCase() === clean.toLowerCase()
  );

  const stack: string[] = [];
  if (clean) stack.push(`'${clean}'`);
  if (catalogEntry?.fallbackFamily) {
    stack.push(`'${catalogEntry.fallbackFamily}'`);
  }
  if (englishFallback && englishFallback !== clean) {
    stack.push(`'${englishFallback}'`);
  }
  if (persianFallback && persianFallback !== clean) {
    stack.push(`'${persianFallback}'`);
  }
  stack.push("'Vazirmatn'", 'sans-serif');

  // Deduplicate preserving order
  return Array.from(new Set(stack)).join(', ');
}

export function getAvailableWeightsForFont(
  familyName: string,
  customFonts: CustomFontRecord[] = []
): number[] {
  const clean = familyName.replace(/['"]/g, '').trim().toLowerCase();
  const customWeights = customFonts
    .filter((f) => f.family.toLowerCase() === clean)
    .map((f) => f.weight);
  const catalogItem = FONT_CATALOG.find((f) => f.family.toLowerCase() === clean);
  const catalogWeights = catalogItem
    ? catalogItem.weights.filter((w) => (w.style ?? 'normal') === 'normal').map((w) => w.weight)
    : [];
  const merged = Array.from(new Set([...catalogWeights, ...customWeights])).sort((a, b) => a - b);
  return merged.length > 0 ? merged : [400, 700];
}

export function detectSystemFontAvailable(family: string): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    const sample = 'ابتثجچحخدذرزسشصضطظعغفقکگلمنوهی 123456';
    ctx.font = '32px monospace';
    const baseWidth = ctx.measureText(sample).width;
    ctx.font = `32px '${family}', monospace`;
    const testWidth = ctx.measureText(sample).width;
    return Math.abs(testWidth - baseWidth) > 0.5;
  } catch {
    return false;
  }
}

export function parseFontFileFormat(
  fileName: string
): 'woff2' | 'woff' | 'truetype' | 'opentype' | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.woff2')) return 'woff2';
  if (lower.endsWith('.woff')) return 'woff';
  if (lower.endsWith('.ttf')) return 'truetype';
  if (lower.endsWith('.otf')) return 'opentype';
  return null;
}

export function getPdfTtfPathForFont(familyName: string): { regular: string; bold: string } {
  const lower = familyName.toLowerCase();
  if (lower.includes('sahel') || lower.includes('roya')) {
    return {
      regular: withBasePath('/fonts/sahel/Sahel-400.ttf'),
      bold: withBasePath('/fonts/sahel/Sahel-700.ttf'),
    };
  }
  if (lower.includes('shabnam') || lower.includes('homa')) {
    return {
      regular: withBasePath('/fonts/shabnam/Shabnam-400.ttf'),
      bold: withBasePath('/fonts/shabnam/Shabnam-700.ttf'),
    };
  }
  if (lower.includes('samim') || lower.includes('koodak')) {
    return {
      regular: withBasePath('/fonts/samim/Samim-400.ttf'),
      bold: withBasePath('/fonts/samim/Samim-700.ttf'),
    };
  }
  return {
    regular: withBasePath('/fonts/vazirmatn/Vazirmatn-400.ttf'),
    bold: withBasePath('/fonts/vazirmatn/Vazirmatn-700.ttf'),
  };
}
