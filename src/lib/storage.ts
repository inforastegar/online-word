import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import {
  BUILT_IN_STYLES,
  DEFAULT_APP_SETTINGS,
  DEFAULT_HEADER_FOOTER,
  DEFAULT_PAGE_SETUP,
  type AppSettings,
  type BackupPayload,
  type CustomFontRecord,
  type DocumentRecord,
} from '@/types/document';
import { formatIsoToJalali, getTodayJalali, formatJalaliSlash } from '@/lib/jalali';

const DB_NAME = 'word-online-local-db';
const DB_VERSION = 1;
const SETTINGS_KEY = 'word-online-settings-v1';

interface WordOnlineDB extends DBSchema {
  documents: {
    key: string;
    value: DocumentRecord;
    indexes: { 'by-updated': string };
  };
  customFonts: {
    key: string;
    value: CustomFontRecord;
  };
}

let dbPromise: Promise<IDBPDatabase<WordOnlineDB>> | null = null;

export function isIndexedDBAvailable(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

export async function getDB(): Promise<IDBPDatabase<WordOnlineDB>> {
  if (!isIndexedDBAvailable()) {
    throw new Error('IndexedDB در این مرورگر در دسترس نیست.');
  }
  if (!dbPromise) {
    dbPromise = openDB<WordOnlineDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('documents')) {
          const docStore = db.createObjectStore('documents', { keyPath: 'id' });
          docStore.createIndex('by-updated', 'updatedAtIso');
        }
        if (!db.objectStoreNames.contains('customFonts')) {
          db.createObjectStore('customFonts', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export function generateId(prefix = 'doc'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

// === Settings (LocalStorage) ===

export function loadSettings(): AppSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_APP_SETTINGS };
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_APP_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_APP_SETTINGS,
      ...parsed,
      defaultMargins: {
        ...DEFAULT_APP_SETTINGS.defaultMargins,
        ...(parsed.defaultMargins ?? {}),
      },
    };
  } catch {
    return { ...DEFAULT_APP_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    return true;
  } catch (err) {
    console.error('Failed to save settings to LocalStorage:', err);
    return false;
  }
}

// === Documents (IndexedDB) ===

export function createBlankDocument(
  settings: AppSettings = DEFAULT_APP_SETTINGS,
  overrides: Partial<DocumentRecord> = {}
): DocumentRecord {
  const nowIso = new Date().toISOString();
  const todayJalali = formatJalaliSlash(getTodayJalali(settings.timezone), true);
  return {
    id: generateId('doc'),
    title: 'سند جدید',
    content: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          attrs: { dir: settings.defaultDirection, textAlign: settings.defaultDirection === 'rtl' ? 'right' : 'left' },
          content: [],
        },
      ],
    },
    plainTextPreview: '',
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
    documentDateIso: nowIso.slice(0, 10),
    documentDateJalali: todayJalali,
    wordCount: 0,
    charCount: 0,
    pageCount: 1,
    defaultDirection: settings.defaultDirection,
    defaultPersianFont: settings.defaultPersianFont,
    defaultEnglishFont: settings.defaultEnglishFont,
    defaultFontSize: settings.defaultFontSize,
    digitMode: settings.defaultDigitMode,
    pageSetup: {
      ...DEFAULT_PAGE_SETUP,
      paperSize: settings.defaultPaperSize,
      margins: { ...settings.defaultMargins },
    },
    headerFooter: structuredClone(DEFAULT_HEADER_FOOTER),
    customStyles: structuredClone(BUILT_IN_STYLES),
    comments: [],
    footnotes: [],
    trackChangesEnabled: false,
    ...overrides,
  };
}

export function createSampleOfficialDocument(settings: AppSettings): DocumentRecord {
  const nowIso = new Date().toISOString();
  const todayJalali = formatJalaliSlash(getTodayJalali(settings.timezone), true);
  return createBlankDocument(settings, {
    title: 'نمونه نامه اداری و گزارش فارسی',
    documentDateJalali: todayJalali,
    wordCount: 92,
    charCount: 540,
    plainTextPreview: 'به نام خدا — گزارش معرفی امکانات ویرایشگر حرفه‌ای ورد آنلاین با پشتیبانی کامل از زبان فارسی، انگلیسی، جدول و خروجی استاندارد DOCX و PDF.',
    headerFooter: {
      ...structuredClone(DEFAULT_HEADER_FOOTER),
      enabled: true,
      header: {
        ...DEFAULT_HEADER_FOOTER.header,
        rightText: 'ورد آنلاین — سند نمونه رسمی',
        showDivider: true,
        showJalaliDate: true,
        jalaliDatePosition: 'left',
      },
      footer: {
        ...DEFAULT_HEADER_FOOTER.footer,
        showDivider: true,
        showPageNumber: true,
        showTotalPages: true,
        pageNumberPosition: 'center',
      },
    },
    content: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          attrs: { dir: 'rtl', textAlign: 'center' },
          content: [{ type: 'text', marks: [{ type: 'bold' }], text: 'به‌نام خدا' }],
        },
        {
          type: 'heading',
          attrs: { level: 1, dir: 'rtl', textAlign: 'right' },
          content: [{ type: 'text', text: 'معرفی و راهنمای شروع کار با ورد آنلاین' }],
        },
        {
          type: 'paragraph',
          attrs: { dir: 'rtl', textAlign: 'justify' },
          content: [
            {
              type: 'text',
              text: '«ورد آنلاین» یک واژه‌پرداز کامل فارسی و انگلیسی است که بدون نیاز به نصب نرم‌افزار یا ثبت‌نام، به‌صورت کاملاً محلی در مرورگر شما اجرا می‌شود. تمام اسناد، تصاویر و تنظیمات فقط روی همین دستگاه (IndexedDB) ذخیره می‌گردند و هیچ محتوایی به سرور ارسال نمی‌شود.',
            },
          ],
        },
        {
          type: 'heading',
          attrs: { level: 2, dir: 'rtl', textAlign: 'right' },
          content: [{ type: 'text', text: 'پشتیبانی از متن ترکیبی فارسی و English (BiDi)' }],
        },
        {
          type: 'paragraph',
          attrs: { dir: 'rtl', textAlign: 'right' },
          content: [
            {
              type: 'text',
              text: 'شما می‌توانید به سادگی کلمات انگلیسی مانند ',
            },
            {
              type: 'text',
              marks: [{ type: 'bold' }],
              text: 'Microsoft Word (DOCX)',
            },
            {
              type: 'text',
              text: ' و اعداد فارسی (۱۴۰۵/۱۰/۰۸) یا انگلیسی (2026) را در کنار یکدیگر بدون به‌هم‌ریختگی نگارش کنید.',
            },
          ],
        },
        {
          type: 'table',
          content: [
            {
              type: 'tableRow',
              content: [
                {
                  type: 'tableHeader',
                  attrs: { backgroundColor: '#e8eef7' },
                  content: [{ type: 'paragraph', attrs: { dir: 'rtl', textAlign: 'right' }, content: [{ type: 'text', marks: [{ type: 'bold' }], text: 'قابلیت' }] }],
                },
                {
                  type: 'tableHeader',
                  attrs: { backgroundColor: '#e8eef7' },
                  content: [{ type: 'paragraph', attrs: { dir: 'rtl', textAlign: 'right' }, content: [{ type: 'text', marks: [{ type: 'bold' }], text: 'توضیحات فنی' }] }],
                },
                {
                  type: 'tableHeader',
                  attrs: { backgroundColor: '#e8eef7' },
                  content: [{ type: 'paragraph', attrs: { dir: 'rtl', textAlign: 'center' }, content: [{ type: 'text', marks: [{ type: 'bold' }], text: 'وضعیت' }] }],
                },
              ],
            },
            {
              type: 'tableRow',
              content: [
                {
                  type: 'tableCell',
                  content: [{ type: 'paragraph', attrs: { dir: 'rtl', textAlign: 'right' }, content: [{ type: 'text', text: 'ذخیره‌سازی کاملاً محلی' }] }],
                },
                {
                  type: 'tableCell',
                  content: [{ type: 'paragraph', attrs: { dir: 'rtl', textAlign: 'right' }, content: [{ type: 'text', text: 'ذخیره خودکار در IndexedDB و کارکرد آفلاین PWA' }] }],
                },
                {
                  type: 'tableCell',
                  content: [{ type: 'paragraph', attrs: { dir: 'rtl', textAlign: 'center' }, content: [{ type: 'text', text: 'فعال ✓' }] }],
                },
              ],
            },
            {
              type: 'tableRow',
              content: [
                {
                  type: 'tableCell',
                  content: [{ type: 'paragraph', attrs: { dir: 'rtl', textAlign: 'right' }, content: [{ type: 'text', text: 'خروجی استاندارد Word و PDF' }] }],
                },
                {
                  type: 'tableCell',
                  content: [{ type: 'paragraph', attrs: { dir: 'rtl', textAlign: 'right' }, content: [{ type: 'text', text: 'خروجی OOXML با فونت Complex Script و PDF برداری قابل جست‌وجو' }] }],
                },
                {
                  type: 'tableCell',
                  content: [{ type: 'paragraph', attrs: { dir: 'rtl', textAlign: 'center' }, content: [{ type: 'text', text: 'فعال ✓' }] }],
                },
              ],
            },
          ],
        },
      ],
    },
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  });
}

export async function listDocuments(): Promise<DocumentRecord[]> {
  const db = await getDB();
  const docs = await db.getAll('documents');
  return docs.sort((a, b) => b.updatedAtIso.localeCompare(a.updatedAtIso));
}

export async function getDocumentById(id: string): Promise<DocumentRecord | undefined> {
  const db = await getDB();
  return db.get('documents', id);
}

export async function saveDocument(doc: DocumentRecord): Promise<void> {
  const db = await getDB();
  await db.put('documents', {
    ...doc,
    updatedAtIso: new Date().toISOString(),
  });
}

export async function deleteDocument(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('documents', id);
}

export async function duplicateDocument(id: string): Promise<DocumentRecord | null> {
  const existing = await getDocumentById(id);
  if (!existing) return null;
  const nowIso = new Date().toISOString();
  const copy: DocumentRecord = {
    ...structuredClone(existing),
    id: generateId('doc'),
    title: `${existing.title} (کپی)`,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };
  await saveDocument(copy);
  return copy;
}

// === Custom Fonts (IndexedDB) ===

export async function listCustomFonts(): Promise<CustomFontRecord[]> {
  const db = await getDB();
  return db.getAll('customFonts');
}

export async function saveCustomFont(font: CustomFontRecord): Promise<void> {
  const db = await getDB();
  await db.put('customFonts', font);
}

export async function deleteCustomFont(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('customFonts', id);
}

// === Persistent Storage & Quota Estimate ===

export interface StorageDiagnostics {
  indexedDbAvailable: boolean;
  localStorageAvailable: boolean;
  persistentGranted: boolean | null;
  usageBytes: number | null;
  quotaBytes: number | null;
  documentCount: number;
  customFontCount: number;
}

export async function requestPersistentStorage(): Promise<boolean | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return null;
  try {
    const already = await navigator.storage.persisted();
    if (already) return true;
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}

export async function getStorageDiagnostics(): Promise<StorageDiagnostics> {
  let localStorageAvailable = false;
  try {
    window.localStorage.setItem('__wo_test__', '1');
    window.localStorage.removeItem('__wo_test__');
    localStorageAvailable = true;
  } catch {
    localStorageAvailable = false;
  }

  let persistentGranted: boolean | null = null;
  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;

  if (typeof navigator !== 'undefined' && navigator.storage) {
    try {
      if (navigator.storage.persisted) {
        persistentGranted = await navigator.storage.persisted();
      }
      if (navigator.storage.estimate) {
        const est = await navigator.storage.estimate();
        usageBytes = est.usage ?? null;
        quotaBytes = est.quota ?? null;
      }
    } catch {
      // ignore unsupported
    }
  }

  let documentCount = 0;
  let customFontCount = 0;
  let indexedDbAvailable = false;
  try {
    const db = await getDB();
    indexedDbAvailable = true;
    documentCount = await db.count('documents');
    customFontCount = await db.count('customFonts');
  } catch {
    indexedDbAvailable = false;
  }

  return {
    indexedDbAvailable,
    localStorageAvailable,
    persistentGranted,
    usageBytes,
    quotaBytes,
    documentCount,
    customFontCount,
  };
}

// === Backup & Restore ===

export async function createFullBackup(settings: AppSettings): Promise<BackupPayload> {
  const [documents, customFonts] = await Promise.all([listDocuments(), listCustomFonts()]);
  const nowIso = new Date().toISOString();
  return {
    schemaVersion: 1,
    appName: 'ورد آنلاین',
    exportedAtIso: nowIso,
    exportedAtJalali: formatIsoToJalali(nowIso, {
      timeZone: settings.timezone,
      includeTime: true,
    }),
    settings,
    documents,
    customFonts,
  };
}

export function validateBackupPayload(raw: unknown): {
  valid: boolean;
  error?: string;
  payload?: BackupPayload;
} {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'ساختار فایل پشتیبان نامعتبر است.' };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.schemaVersion !== 1 || !Array.isArray(obj.documents)) {
    return {
      valid: false,
      error: 'این فایل یک نسخه پشتیبان معتبر «ورد آنلاین» نیست یا نسخه آن پشتیبانی نمی‌شود.',
    };
  }
  for (const doc of obj.documents) {
    if (!doc || typeof doc !== 'object' || !('id' in doc) || !('title' in doc)) {
      return { valid: false, error: 'برخی اسناد داخل فایل پشتیبان ساختار ناقص دارند.' };
    }
  }
  return { valid: true, payload: obj as unknown as BackupPayload };
}

export async function restoreFromBackup(
  payload: BackupPayload,
  mode: 'merge' | 'replace'
): Promise<{ importedDocs: number; importedFonts: number }> {
  const db = await getDB();

  if (mode === 'replace') {
    await db.clear('documents');
    await db.clear('customFonts');
  }

  let importedDocs = 0;
  for (const doc of payload.documents) {
    if (mode === 'merge') {
      const exists = await db.get('documents', doc.id);
      if (exists) {
        // Prevent accidental overwrite on merge: import as a separate copy
        await db.put('documents', {
          ...doc,
          id: generateId('doc'),
          title: `${doc.title} (بازیابی‌شده)`,
        });
      } else {
        await db.put('documents', doc);
      }
    } else {
      await db.put('documents', doc);
    }
    importedDocs += 1;
  }

  let importedFonts = 0;
  if (Array.isArray(payload.customFonts)) {
    for (const font of payload.customFonts) {
      await db.put('customFonts', font);
      importedFonts += 1;
    }
  }

  if (payload.settings) {
    saveSettings({ ...DEFAULT_APP_SETTINGS, ...payload.settings });
  }

  return { importedDocs, importedFonts };
}

export async function clearAllLocalData(): Promise<void> {
  if (isIndexedDBAvailable()) {
    const db = await getDB();
    await db.clear('documents');
    await db.clear('customFonts');
  }
  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(SETTINGS_KEY);
  }
}

export function formatBytes(bytes: number | null): string {
  if (bytes === null || Number.isNaN(bytes)) return 'نامشخص';
  if (bytes < 1024) return `${bytes} بایت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} کیلوبایت`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} مگابایت`;
}
