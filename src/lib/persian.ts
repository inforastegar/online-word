import type { DigitMode, TextDirection } from '@/types/document';

export const ZWNJ = '\u200C';
const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

/**
 * Standardizes Arabic characters to standard Persian Unicode characters:
 * ي (U+064A) & ى (U+0649) -> ی (U+06CC)
 * ك (U+0643) -> ک (U+06A9)
 * Arabic-Indic digits (٠-٩) -> Persian digits (۰-۹)
 */
export function normalizePersianCharacters(text: string): string {
  return text
    .replace(/\u064A/g, '\u06CC') // ي -> ی
    .replace(/\u0649/g, '\u06CC') // ى -> ی
    .replace(/\u0643/g, '\u06A9') // ك -> ک
    .replace(/\u06C0/g, '\u0647\u0654') // ۀ normalized safely if needed
    .replace(/[\u0660-\u0669]/g, (c) => PERSIAN_DIGITS[c.charCodeAt(0) - 0x0660]);
}

/**
 * Converts digits to Persian (۰-۹)
 */
export function toPersianDigits(text: string): string {
  return text
    .replace(/[0-9]/g, (d) => PERSIAN_DIGITS[Number(d)])
    .replace(/[\u0660-\u0669]/g, (d) => PERSIAN_DIGITS[d.charCodeAt(0) - 0x0660]);
}

/**
 * Converts Persian/Arabic digits to English ASCII digits (0-9)
 */
export function toEnglishDigits(text: string): string {
  return text
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

/**
 * Applies digit mode (persian / english / auto) non-destructively for display or conversion
 */
export function applyDigitMode(text: string, mode: DigitMode): string {
  if (mode === 'persian') return toPersianDigits(text);
  if (mode === 'english') return toEnglishDigits(text);
  return text;
}

/**
 * Inserts proper Persian ZWNJ (نیم‌فاصله) in common prefixes/suffixes
 */
export function fixPersianHalfSpaces(text: string): string {
  let out = normalizePersianCharacters(text);
  // Common prefix: می / نمی before verbs
  out = out.replace(/(^|\s)(ن?می)\s+([\u0600-\u06FF]{2,})/g, `$1$2${ZWNJ}$3`);
  // Common plural suffix: ها / های / هایی / هایش
  out = out.replace(/([\u0600-\u06FF]{2,})\s+(ها(?:ی|یی|یش|یم|یت|یمان|یتان|یشان)?)(?=$|\s|[،؛.؟!:])/g, `$1${ZWNJ}$2`);
  // Common suffix: تر / ترین
  out = out.replace(/([\u0600-\u06FF]{2,})\s+(تر(?:ین)?)(?=$|\s|[،؛.؟!:])/g, `$1${ZWNJ}$2`);
  // Clean multiple spaces
  out = out.replace(/ {2,}/g, ' ');
  return out;
}

/**
 * Detects dominant text direction using first strong Unicode BiDi character
 */
export function detectTextDirection(text: string, fallback: TextDirection = 'rtl'): TextDirection {
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    // Arabic / Persian / Hebrew blocks
    if (
      (code >= 0x0590 && code <= 0x08ff) ||
      (code >= 0xfb50 && code <= 0xfdff) ||
      (code >= 0xfe70 && code <= 0xfeff)
    ) {
      return 'rtl';
    }
    // Latin strong letters
    if ((code >= 0x0041 && code <= 0x005a) || (code >= 0x0061 && code <= 0x007a)) {
      return 'ltr';
    }
  }
  return fallback;
}

/**
 * Checks whether a string contains Persian/Arabic characters
 */
export function containsPersianOrArabic(text: string): boolean {
  return /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
}

/**
 * Accurate word and character statistics for Persian, English, and mixed text
 */
export function computeTextStats(text: string): {
  words: number;
  charsWithSpaces: number;
  charsWithoutSpaces: number;
  paragraphs: number;
} {
  const cleaned = text.replace(/\r\n/g, '\n');
  const trimmed = cleaned.trim();
  const words = trimmed
    ? trimmed
        .split(/[\s\u00A0]+/)
        .filter((token) => token.replace(/[.,،؛:؟!()\[\]{}«»"'`\-–—_\/\\]+/g, '').length > 0).length
    : 0;
  const charsWithSpaces = cleaned.replace(/\n/g, '').length;
  const charsWithoutSpaces = cleaned.replace(/[\s\u00A0\u200C]/g, '').length;
  const paragraphs = trimmed ? trimmed.split(/\n+/).filter((p) => p.trim().length > 0).length : 0;
  return { words, charsWithSpaces, charsWithoutSpaces, paragraphs };
}

/**
 * Sanitizes a filename safely for macOS, Windows, and Linux while keeping Persian,
 * English, numbers, spaces, hyphens, and underscores intact.
 */
export function sanitizeFileName(rawName: string, extension?: string): string {
  let name = normalizePersianCharacters(rawName || '')
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '-')
    .replace(/\s+/g, ' ')
    .replace(/^\.+|\.+$/g, '')
    .trim();

  if (!name) {
    name = 'سند-بدون-عنوان';
  }

  // Prevent Windows reserved device names
  if (/^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/i.test(name)) {
    name = `${name}-doc`;
  }

  if (extension) {
    const cleanExt = extension.replace(/^\./, '').toLowerCase();
    const extRegex = new RegExp(`\\.${cleanExt}$`, 'i');
    name = name.replace(extRegex, '');
    return `${name}.${cleanExt}`;
  }

  return name;
}

/**
 * Basic Persian spelling / typography issue checker (offline, heuristic)
 */
export interface PersianCheckIssue {
  type: 'arabic-char' | 'half-space' | 'double-space' | 'english-punctuation';
  original: string;
  suggestion: string;
  message: string;
}

export function analyzePersianTextIssues(text: string): PersianCheckIssue[] {
  const issues: PersianCheckIssue[] = [];
  if (/[\u064A\u0643\u0649]/.test(text)) {
    issues.push({
      type: 'arabic-char',
      original: 'ي / ك',
      suggestion: 'ی / ک',
      message: 'کاراکترهای عربی (ي یا ك) در متن وجود دارد که بهتر است به استاندارد فارسی (ی و ک) تبدیل شوند.',
    });
  }
  const halfSpaceMatches = text.match(/(?:^|\s)(ن?می)\s+[\u0600-\u06FF]{2,}/g);
  if (halfSpaceMatches && halfSpaceMatches.length > 0) {
    issues.push({
      type: 'half-space',
      original: halfSpaceMatches[0].trim(),
      suggestion: halfSpaceMatches[0].trim().replace(/\s+/, ZWNJ),
      message: `${halfSpaceMatches.length} مورد فاصله به جای نیم‌فاصله (مثلاً «می شود» به جای «می‌شود») شناسایی شد.`,
    });
  }
  if (/ {2,}/.test(text)) {
    issues.push({
      type: 'double-space',
      original: '  ',
      suggestion: ' ',
      message: 'فاصله‌های تکراری متوالی در متن وجود دارد.',
    });
  }
  if (containsPersianOrArabic(text) && /[\u0600-\u06FF][,?;]/.test(text)) {
    issues.push({
      type: 'english-punctuation',
      original: ', ? ;',
      suggestion: '، ؟ ؛',
      message: 'علائم نگارشی انگلیسی در کنار متن فارسی استفاده شده است.',
    });
  }
  return issues;
}
