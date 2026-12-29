/**
 * Timezone-independent Jalali (Solar Hijri) <-> Gregorian calendar utilities
 * Default timezone: Asia/Tehran (configurable)
 * Pairs with @majidh1/jalalidatepicker for all UI date selection inputs.
 */

export interface JalaliDate {
  year: number;
  month: number; // 1..12
  day: number;   // 1..31
}

export interface GregorianDate {
  year: number;
  month: number; // 1..12
  day: number;   // 1..31
}

export const JALALI_MONTH_NAMES = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const;

export const PERSIAN_WEEKDAYS = [
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنج‌شنبه',
  'جمعه',
  'شنبه',
] as const;

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigitsStr(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)]);
}

export function toEnglishDigitsStr(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
}

function div(a: number, b: number): number {
  return Math.trunc(a / b);
}

function mod(a: number, b: number): number {
  return a - div(a, b) * b;
}

/**
 * Pure astronomical/arithmetical Gregorian to Julian Day Number (timezone-independent)
 */
export function g2d(gy: number, gm: number, gd: number): number {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * mod(gm + 9, 12) + 2, 5) +
    gd -
    34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

/**
 * Julian Day Number to Gregorian date
 */
export function d2g(jdn: number): GregorianDate {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { year: gy, month: gm, day: gd };
}

/**
 * Jalali calendar leap year break calculation (Behdad Esfahbod / Kazem algorithm)
 */
function jalCal(jy: number): { leap: number; gy: number; march: number } {
  const breaks = [
    -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097,
    2192, 2262, 2324, 2394, 2456, 3178,
  ];
  const gy = jy + 621;
  let leapJ = -14;
  let jp = breaks[0];
  let jump = 0;

  for (let i = 1; i < breaks.length; i += 1) {
    const jm = breaks[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }

  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) {
    leapJ += 1;
  }

  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;

  if (jump - n < 6) {
    n = n - jump + div(jump + 4, 33) * 33;
  }
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) {
    leap = 4;
  }

  return { leap, gy, march };
}

export function j2d(jy: number, jm: number, jd: number): number {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}

export function d2j(jdn: number): JalaliDate {
  const gy = d2g(jdn).year;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;

  if (k >= 0) {
    if (k <= 185) {
      const jm = 1 + div(k, 31);
      const jd = mod(k, 31) + 1;
      return { year: jy, month: jm, day: jd };
    }
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }

  const jm = 7 + div(k, 30);
  const jd = mod(k, 30) + 1;
  return { year: jy, month: jm, day: jd };
}

export function gregorianToJalali(gy: number, gm: number, gd: number): JalaliDate {
  return d2j(g2d(gy, gm, gd));
}

export function jalaliToGregorian(jy: number, jm: number, jd: number): GregorianDate {
  return d2g(j2d(jy, jm, jd));
}

export function isValidJalaliDate(jy: number, jm: number, jd: number): boolean {
  if (!Number.isInteger(jy) || !Number.isInteger(jm) || !Number.isInteger(jd)) return false;
  if (jy < 1200 || jy > 1600 || jm < 1 || jm > 12 || jd < 1) return false;
  const maxDay = jm <= 6 ? 31 : jm <= 11 ? 30 : jalCal(jy).leap === 0 ? 30 : 29;
  return jd <= maxDay;
}

/**
 * Extracts calendar Y/M/D and H:m in a specific IANA timezone (default Asia/Tehran)
 * without relying on local OS timezone offset.
 */
export function getGregorianPartsInTimeZone(
  date: Date = new Date(),
  timeZone: string = 'Asia/Tehran'
): GregorianDate & { hour: number; minute: number; weekdayIndex: number } {
  try {
    const fmt = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
      hour12: false,
    });
    const parts = fmt.formatToParts(date);
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '0';
    const wdMap: Record<string, number> = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
    };
    const hr = Number(get('hour'));
    return {
      year: Number(get('year')),
      month: Number(get('month')),
      day: Number(get('day')),
      hour: hr === 24 ? 0 : hr,
      minute: Number(get('minute')),
      weekdayIndex: wdMap[get('weekday')] ?? date.getUTCDay(),
    };
  } catch {
    return {
      year: date.getUTCFullYear(),
      month: date.getUTCMonth() + 1,
      day: date.getUTCDate(),
      hour: date.getUTCHours(),
      minute: date.getUTCMinutes(),
      weekdayIndex: date.getUTCDay(),
    };
  }
}

export function getTodayJalali(timeZone: string = 'Asia/Tehran'): JalaliDate {
  const g = getGregorianPartsInTimeZone(new Date(), timeZone);
  return gregorianToJalali(g.year, g.month, g.day);
}

export function formatJalaliSlash(
  j: JalaliDate,
  persianDigits: boolean = true
): string {
  const raw = `${j.year}/${String(j.month).padStart(2, '0')}/${String(j.day).padStart(2, '0')}`;
  return persianDigits ? toPersianDigitsStr(raw) : raw;
}

export function formatJalaliLong(
  j: JalaliDate,
  persianDigits: boolean = true
): string {
  const monthName = JALALI_MONTH_NAMES[j.month - 1] ?? '';
  const raw = `${j.day} ${monthName} ${j.year}`;
  return persianDigits ? toPersianDigitsStr(raw) : raw;
}

export function formatIsoToJalali(
  isoString: string,
  options: {
    timeZone?: string;
    includeTime?: boolean;
    longMonth?: boolean;
    persianDigits?: boolean;
  } = {}
): string {
  const {
    timeZone = 'Asia/Tehran',
    includeTime = false,
    longMonth = false,
    persianDigits = true,
  } = options;

  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';

  const parts = getGregorianPartsInTimeZone(date, timeZone);
  const j = gregorianToJalali(parts.year, parts.month, parts.day);
  const dateStr = longMonth
    ? formatJalaliLong(j, persianDigits)
    : formatJalaliSlash(j, persianDigits);

  if (!includeTime) return dateStr;

  const timeStr = `${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}`;
  return `${dateStr} - ${persianDigits ? toPersianDigitsStr(timeStr) : timeStr}`;
}

export function parseJalaliString(value: string): JalaliDate | null {
  const normalized = toEnglishDigitsStr(value.trim()).replace(/-/g, '/');
  const match = normalized.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!isValidJalaliDate(year, month, day)) return null;
  return { year, month, day };
}

export function jalaliStringToIsoDate(value: string): string | null {
  const parsed = parseJalaliString(value);
  if (!parsed) return null;
  const g = jalaliToGregorian(parsed.year, parsed.month, parsed.day);
  return `${g.year}-${String(g.month).padStart(2, '0')}-${String(g.day).padStart(2, '0')}`;
}

export function isoDateToJalaliString(isoDate: string, persianDigits: boolean = true): string {
  const match = isoDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) {
    return formatIsoToJalali(isoDate, { persianDigits });
  }
  const j = gregorianToJalali(Number(match[1]), Number(match[2]), Number(match[3]));
  return formatJalaliSlash(j, persianDigits);
}
