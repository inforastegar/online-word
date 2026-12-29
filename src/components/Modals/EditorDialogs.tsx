'use client';

import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileUp,
  Loader2,
  X,
} from 'lucide-react';
import {
  MARGIN_PRESETS,
  PAPER_DIMENSIONS_MM,
  type AppSettings,
  type CustomStyleDefinition,
  type DocumentRecord,
  type ImportReport,
  type PageOrientation,
  type PageSetup,
  type PaperSize,
} from '@/types/document';
import JalaliDateInput from '@/components/JalaliDateInput';
import { formatJalaliLong, formatJalaliSlash, getTodayJalali, parseJalaliString } from '@/lib/jalali';
import { FONT_CATALOG } from '@/lib/fonts';
import { toPersianDigits, ZWNJ } from '@/lib/persian';

// === 1. Date Insert Modal (powered by @majidh1/jalalidatepicker) ===
export function DateInsertModal({
  open,
  timeZone,
  onInsert,
  onClose,
}: {
  open: boolean;
  timeZone: string;
  onInsert: (formattedDate: string, isoDate: string | null) => void;
  onClose: () => void;
}) {
  const todayStr = formatJalaliSlash(getTodayJalali(timeZone), true);
  const [jalaliVal, setJalaliVal] = useState(todayStr);
  const [isoVal, setIsoVal] = useState<string | null>(new Date().toISOString().slice(0, 10));
  const [style, setStyle] = useState<'slash' | 'long' | 'iso'>('slash');

  if (!open) return null;

  const parsed = parseJalaliString(jalaliVal) ?? getTodayJalali(timeZone);
  const preview =
    style === 'long'
      ? formatJalaliLong(parsed, true)
      : style === 'iso'
        ? isoVal || ''
        : formatJalaliSlash(parsed, true);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden" dir="rtl">
        <div className="flex items-center justify-between bg-[#2B579A] px-4 py-3 text-white">
          <h3 className="text-sm font-semibold">درج تاریخ شمسی (jalaliDatePicker)</h3>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-white/15">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-4 space-y-3 text-xs">
          <div>
            <label className="block mb-1 font-semibold">انتخاب تاریخ از تقویم شمسی:</label>
            <JalaliDateInput
              value={jalaliVal}
              onChange={(j, iso) => {
                setJalaliVal(j);
                setIsoVal(iso);
              }}
              timeZone={timeZone}
            />
          </div>
          <div className="space-y-1.5">
            <label className="block font-semibold">قالب درج در متن:</label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="radio" checked={style === 'slash'} onChange={() => setStyle('slash')} className="accent-[#2B579A]" />
              عددی فارسی ({formatJalaliSlash(parsed, true)})
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="radio" checked={style === 'long'} onChange={() => setStyle('long')} className="accent-[#2B579A]" />
              حروفی کامل ({formatJalaliLong(parsed, true)})
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="radio" checked={style === 'iso'} onChange={() => setStyle('iso')} className="accent-[#2B579A]" />
              معادل استاندارد میلادی ISO ({isoVal || '—'})
            </label>
          </div>
          <div className="rounded bg-slate-100 dark:bg-slate-800 p-2.5 text-center font-semibold text-sm">
            پیش‌نمایش: {preview}
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 dark:border-slate-700 px-4 py-2.5 bg-slate-50 dark:bg-slate-800/70">
          <button type="button" onClick={onClose} className="rounded border border-slate-300 px-3 py-1.5 text-xs">
            انصراف
          </button>
          <button
            type="button"
            onClick={() => {
              onInsert(preview, isoVal);
              onClose();
            }}
            className="rounded bg-[#2B579A] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1E3F72]"
          >
            درج در سند
          </button>
        </div>
      </div>
    </div>
  );
}

// === 2. Page Setup Modal ===
export function PageSetupModal({
  open,
  pageSetup,
  documentDateJalali,
  timeZone,
  onSave,
  onClose,
}: {
  open: boolean;
  pageSetup: PageSetup;
  documentDateJalali?: string;
  timeZone: string;
  onSave: (setup: PageSetup, docDateJalali: string, docDateIso: string | null) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<PageSetup>(() => structuredClone(pageSetup));
  const [docDate, setDocDate] = useState(
    documentDateJalali || formatJalaliSlash(getTodayJalali(timeZone), true)
  );
  const [docDateIso, setDocDateIso] = useState<string | null>(null);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden" dir="rtl">
        <div className="flex items-center justify-between bg-[#2B579A] px-4 py-3 text-white">
          <h3 className="text-sm font-semibold">تنظیمات صفحه و کاغذ (Page Setup)</h3>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-white/15">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[75vh] overflow-y-auto p-4 space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block mb-1 font-semibold">اندازه کاغذ:</label>
              <select
                value={draft.paperSize}
                onChange={(e) => setDraft({ ...draft, paperSize: e.target.value as PaperSize })}
                className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-1.5"
              >
                {(Object.keys(PAPER_DIMENSIONS_MM) as PaperSize[]).map((sz) => (
                  <option key={sz} value={sz}>
                    {PAPER_DIMENSIONS_MM[sz].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block mb-1 font-semibold">جهت صفحه:</label>
              <select
                value={draft.orientation}
                onChange={(e) =>
                  setDraft({ ...draft, orientation: e.target.value as PageOrientation })
                }
                className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-1.5"
              >
                <option value="portrait">عمودی (Portrait)</option>
                <option value="landscape">افقی (Landscape)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block mb-1 font-semibold">الگوی آماده حاشیه‌ها:</label>
            <div className="flex flex-wrap gap-1.5">
              {MARGIN_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setDraft({ ...draft, margins: { ...preset.margins } })}
                  className="rounded border border-slate-300 dark:border-slate-600 px-2 py-1 text-[11px] hover:border-[#2B579A] hover:bg-blue-50 dark:hover:bg-slate-800"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                ['top', 'بالا (mm)'],
                ['bottom', 'پایین (mm)'],
                ['right', 'راست (mm)'],
                ['left', 'چپ (mm)'],
              ] as const
            ).map(([k, lbl]) => (
              <div key={k}>
                <label className="block mb-1 text-[11px] text-slate-600 dark:text-slate-300">{lbl}</label>
                <input
                  type="number"
                  min={5}
                  max={80}
                  step={0.5}
                  value={draft.margins[k]}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      margins: { ...draft.margins, [k]: Number(e.target.value) || 20 },
                    })
                  }
                  className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-1.5"
                />
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block mb-1 font-semibold">تعداد ستون‌ها:</label>
              <select
                value={draft.columns}
                onChange={(e) => setDraft({ ...draft, columns: Number(e.target.value) as 1 | 2 | 3 })}
                className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-1.5"
              >
                <option value={1}>تک‌ستونه (۱)</option>
                <option value={2}>دوستونه (۲)</option>
                <option value={3}>سه‌ستونه (۳)</option>
              </select>
            </div>
            <div>
              <label className="block mb-1 font-semibold">رنگ پس‌زمینه صفحه:</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={draft.backgroundColor || '#ffffff'}
                  onChange={(e) => setDraft({ ...draft, backgroundColor: e.target.value })}
                  className="h-8 w-10 cursor-pointer rounded border"
                />
                <button
                  type="button"
                  onClick={() => setDraft({ ...draft, backgroundColor: '#ffffff' })}
                  className="text-[11px] text-[#2B579A] hover:underline"
                >
                  بازنشانی به سفید
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block mb-1 font-semibold">تاریخ رسمی سند (تقویم شمسی):</label>
            <JalaliDateInput
              value={docDate}
              onChange={(j, iso) => {
                setDocDate(j);
                setDocDateIso(iso);
              }}
              timeZone={timeZone}
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 dark:border-slate-700 px-4 py-2.5 bg-slate-50 dark:bg-slate-800/70">
          <button type="button" onClick={onClose} className="rounded border border-slate-300 px-3 py-1.5 text-xs">
            انصراف
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(draft, docDate, docDateIso);
              onClose();
            }}
            className="rounded bg-[#2B579A] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1E3F72]"
          >
            اعمال تنظیمات
          </button>
        </div>
      </div>
    </div>
  );
}

// === 3. Import Document Modal with Progress & Compatibility Report ===
export function ImportDocumentModal({
  open,
  settings,
  onImported,
  onClose,
}: {
  open: boolean;
  settings: AppSettings;
  onImported: (doc: DocumentRecord, report: ImportReport) => void;
  onClose: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [report, setReport] = useState<ImportReport | null>(null);
  const [importedDoc, setImportedDoc] = useState<DocumentRecord | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const processFile = async (file: File) => {
    setBusy(true);
    setError(null);
    setReport(null);
    setImportedDoc(null);
    try {
      const { importDocumentFile } = await import('@/lib/import/importManager');
      const res = await importDocumentFile(file, settings, (pct, lbl) => {
        setProgress(pct);
        setProgressLabel(lbl);
      });
      setImportedDoc(res.doc);
      setReport(res.report);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در خواندن فایل.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-xs">
      <div className="w-full max-w-xl rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden" dir="rtl">
        <div className="flex items-center justify-between bg-[#2B579A] px-4 py-3 text-white">
          <div className="flex items-center gap-2">
            <FileUp className="h-4 w-4" />
            <h3 className="text-sm font-semibold">باز کردن و وارد کردن فایل (DOCX, TXT, RTF, HTML, ODT)</h3>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-white/15">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 text-xs">
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files?.[0];
              if (f) void processFile(f);
            }}
            onClick={() => fileRef.current?.click()}
            className="cursor-pointer rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800/60 p-6 text-center hover:border-[#2B579A] transition-colors"
          >
            <input
              ref={fileRef}
              type="file"
              accept=".docx,.txt,.rtf,.html,.htm,.odt"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void processFile(f);
              }}
              className="hidden"
            />
            <FileUp className="mx-auto h-8 w-8 text-[#2B579A] mb-2" />
            <div className="font-semibold text-sm text-slate-800 dark:text-slate-100">
              فایل را اینجا بکشید و رها کنید یا برای انتخاب کلیک کنید
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              فرمت‌های پشتیبانی‌شده: DOCX، TXT، RTF، HTML و ODT • پردازش کاملاً محلی در حافظه مرورگر (بدون تغییر فایل اصلی)
            </p>
          </div>

          {busy && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-[#2B579A] font-medium">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{progressLabel || 'در حال پردازش...'}</span>
              </div>
              <div className="h-2 w-full rounded bg-slate-200 overflow-hidden">
                <div
                  className="h-full bg-[#2B579A] transition-all"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {error && (
            <div className="rounded border border-red-300 bg-red-50 px-3 py-2 text-red-700">
              {error}
            </div>
          )}

          {report && importedDoc && (
            <div className="rounded-md border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20 p-3 space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                گزارش وارد کردن سند «{report.fileName}» ({report.format})
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded bg-white dark:bg-slate-800 p-2 border border-slate-200 dark:border-slate-700">
                  <div className="text-base font-bold text-[#2B579A]">
                    {toPersianDigits(String(report.paragraphCount))}
                  </div>
                  <div className="text-[10.5px] text-slate-500">پاراگراف / تیتر</div>
                </div>
                <div className="rounded bg-white dark:bg-slate-800 p-2 border border-slate-200 dark:border-slate-700">
                  <div className="text-base font-bold text-[#2B579A]">
                    {toPersianDigits(String(report.tableCount))}
                  </div>
                  <div className="text-[10.5px] text-slate-500">جدول</div>
                </div>
                <div className="rounded bg-white dark:bg-slate-800 p-2 border border-slate-200 dark:border-slate-700">
                  <div className="text-base font-bold text-[#2B579A]">
                    {toPersianDigits(String(report.imageCount))}
                  </div>
                  <div className="text-[10.5px] text-slate-500">تصویر</div>
                </div>
              </div>

              {report.detectedFonts.length > 0 && (
                <div>
                  <span className="font-semibold">فونت‌های شناسایی‌شده: </span>
                  <span className="text-slate-600 dark:text-slate-300">
                    {report.detectedFonts.join('، ')}
                  </span>
                </div>
              )}

              <div>
                <div className="font-semibold mb-0.5">موارد حفظ‌شده:</div>
                <ul className="list-disc pr-5 space-y-0.5 text-slate-700 dark:text-slate-300">
                  {report.preserved.map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>

              {report.warnings.length > 0 && (
                <div className="rounded border border-amber-300 bg-amber-50 dark:bg-amber-950/30 p-2 space-y-1">
                  <div className="flex items-center gap-1 font-semibold text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    موارد تغییریافته یا پشتیبانی‌نشده:
                  </div>
                  <ul className="list-disc pr-5 text-[11px] text-amber-900 dark:text-amber-200">
                    {report.warnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 dark:border-slate-700 px-4 py-2.5 bg-slate-50 dark:bg-slate-800/70">
          <button type="button" onClick={onClose} className="rounded border border-slate-300 px-3 py-1.5 text-xs">
            بستن
          </button>
          {importedDoc && report && (
            <button
              type="button"
              onClick={() => {
                onImported(importedDoc, report);
                onClose();
              }}
              className="rounded bg-[#2B579A] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1E3F72]"
            >
              ذخیره به‌عنوان سند محلی و باز کردن در ویرایشگر
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// === 4. Special Characters & Symbols Modal ===
const SPECIAL_CHAR_GROUPS = [
  {
    title: 'نگارش فارسی و علائم ویژه',
    chars: [
      { ch: ZWNJ, label: 'نیم‌فاصله (ZWNJ)' },
      { ch: '«', label: 'گیومه باز' },
      { ch: '»', label: 'گیومه بسته' },
      { ch: '،', label: 'ویرگول فارسی' },
      { ch: '؛', label: 'نقطه‌ویرگول فارسی' },
      { ch: '؟', label: 'علامت سؤال فارسی' },
      { ch: 'ـ', label: 'کشیده' },
      { ch: '﷼', label: 'ریال' },
      { ch: '٪', label: 'درصد فارسی' },
      { ch: '…', label: 'سه‌نقطه' },
      { ch: '–', label: 'خط تیره کوتاه' },
      { ch: '—', label: 'خط تیره بلند' },
    ],
  },
  {
    title: 'ریاضی و علمی',
    chars: ['±', '×', '÷', '≠', '≈', '≤', '≥', '∞', '√', '∑', '∏', '∫', 'π', '°', 'µ', 'α', 'β', 'Ω', 'Δ', '∈'].map(
      (ch) => ({ ch, label: ch })
    ),
  },
  {
    title: 'فلش‌ها و نشانه‌ها',
    chars: ['←', '→', '↑', '↓', '↔', '⇐', '⇒', '✓', '✗', '★', '●', '◆', '§', '©', '®', '™', '€', '$', '£'].map(
      (ch) => ({ ch, label: ch })
    ),
  },
];

export function SpecialCharsModal({
  open,
  onInsert,
  onClose,
}: {
  open: boolean;
  onInsert: (char: string) => void;
  onClose: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-xs">
      <div className="w-full max-w-lg rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden" dir="rtl">
        <div className="flex items-center justify-between bg-[#2B579A] px-4 py-3 text-white">
          <h3 className="text-sm font-semibold">درج نمادها و کاراکترهای ویژه</h3>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-white/15">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto p-4 space-y-4 text-xs">
          {SPECIAL_CHAR_GROUPS.map((g) => (
            <div key={g.title}>
              <div className="font-semibold mb-2 text-slate-700 dark:text-slate-300">{g.title}</div>
              <div className="flex flex-wrap gap-1.5">
                {g.chars.map((c, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      onInsert(c.ch);
                      onClose();
                    }}
                    title={c.label}
                    className="min-w-[36px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-sm hover:border-[#2B579A] hover:bg-blue-50 dark:hover:bg-slate-700"
                  >
                    {c.ch === ZWNJ ? 'نیم‌فاصله' : c.ch}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// === 5. Hyperlink Modal ===
export function HyperlinkModal({
  open,
  initialUrl = '',
  onConfirm,
  onClose,
}: {
  open: boolean;
  initialUrl?: string;
  onConfirm: (url: string, label?: string) => void;
  onClose: () => void;
}) {
  const [url, setUrl] = useState(initialUrl || 'https://');
  const [label, setLabel] = useState('');
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden" dir="rtl">
        <div className="flex items-center justify-between bg-[#2B579A] px-4 py-3 text-white">
          <h3 className="text-sm font-semibold">درج پیوند (Hyperlink)</h3>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-white/15">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-4 space-y-3 text-xs">
          <div>
            <label className="block mb-1 font-semibold">نشانی اینترنتی (URL):</label>
            <input
              type="url"
              dir="ltr"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com"
              className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-1.5"
              autoFocus
            />
          </div>
          <div>
            <label className="block mb-1 font-semibold">متن نمایشی (اختیاری اگر متنی انتخاب نکرده‌اید):</label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="مثلاً مشاهده وب‌سایت"
              className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-1.5"
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 dark:border-slate-700 px-4 py-2.5 bg-slate-50 dark:bg-slate-800/70">
          <button type="button" onClick={onClose} className="rounded border border-slate-300 px-3 py-1.5 text-xs">
            انصراف
          </button>
          <button
            type="button"
            onClick={() => {
              if (url.trim()) onConfirm(url.trim(), label.trim() || undefined);
              onClose();
            }}
            className="rounded bg-[#2B579A] px-4 py-1.5 text-xs font-semibold text-white"
          >
            درج پیوند
          </button>
        </div>
      </div>
    </div>
  );
}

// === 6. Math Formula Modal ===
const MATH_PRESETS = [
  'E = mc²',
  'x = (-b ± √(b² - 4ac)) / 2a',
  '∑(i=1..n) i = n(n+1)/2',
  '∫ f(x) dx = F(b) - F(a)',
  'sin²(θ) + cos²(θ) = 1',
  'A = πr²',
];

export function MathFormulaModal({
  open,
  onInsert,
  onClose,
}: {
  open: boolean;
  onInsert: (formula: string) => void;
  onClose: () => void;
}) {
  const [formula, setFormula] = useState('E = mc²');
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden" dir="rtl">
        <div className="flex items-center justify-between bg-[#2B579A] px-4 py-3 text-white">
          <h3 className="text-sm font-semibold">درج فرمول ریاضی</h3>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-white/15">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-4 space-y-3 text-xs">
          <div>
            <label className="block mb-1 font-semibold">عبارت ریاضی:</label>
            <input
              type="text"
              dir="ltr"
              value={formula}
              onChange={(e) => setFormula(e.target.value)}
              className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <div className="mb-1 text-slate-500">فرمول‌های پرکاربرد:</div>
            <div className="flex flex-wrap gap-1.5">
              {MATH_PRESETS.map((p) => (
                <button
                  key={p}
                  type="button"
                  dir="ltr"
                  onClick={() => setFormula(p)}
                  className="rounded border border-slate-200 dark:border-slate-700 px-2 py-1 font-mono text-[11px] hover:border-[#2B579A]"
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 dark:border-slate-700 px-4 py-2.5 bg-slate-50 dark:bg-slate-800/70">
          <button type="button" onClick={onClose} className="rounded border border-slate-300 px-3 py-1.5 text-xs">
            انصراف
          </button>
          <button
            type="button"
            onClick={() => {
              if (formula.trim()) onInsert(formula.trim());
              onClose();
            }}
            className="rounded bg-[#2B579A] px-4 py-1.5 text-xs font-semibold text-white"
          >
            درج فرمول
          </button>
        </div>
      </div>
    </div>
  );
}

// === 7. Custom Style Creator Modal ===
export function StyleEditorModal({
  open,
  onSaveStyle,
  onClose,
}: {
  open: boolean;
  onSaveStyle: (style: CustomStyleDefinition) => void;
  onClose: () => void;
}) {
  const [labelFa, setLabelFa] = useState('استایل اختصاصی');
  const [baseTag, setBaseTag] = useState<'p' | 'h1' | 'h2' | 'h3'>('p');
  const [fontFamily, setFontFamily] = useState('Vazirmatn');
  const [fontSize, setFontSize] = useState(13);
  const [fontWeight, setFontWeight] = useState(600);
  const [color, setColor] = useState('#1e3a8a');

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden" dir="rtl">
        <div className="flex items-center justify-between bg-[#2B579A] px-4 py-3 text-white">
          <h3 className="text-sm font-semibold">ساخت استایل اختصاصی (Custom Style)</h3>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-white/15">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-4 space-y-3 text-xs">
          <div>
            <label className="block mb-1 font-semibold">نام استایل:</label>
            <input
              type="text"
              value={labelFa}
              onChange={(e) => setLabelFa(e.target.value)}
              className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-1.5"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block mb-1 font-semibold">نوع پایه:</label>
              <select
                value={baseTag}
                onChange={(e) => setBaseTag(e.target.value as 'p' | 'h1' | 'h2' | 'h3')}
                className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-1.5"
              >
                <option value="p">پاراگراف</option>
                <option value="h1">تیتر ۱</option>
                <option value="h2">تیتر ۲</option>
                <option value="h3">تیتر ۳</option>
              </select>
            </div>
            <div>
              <label className="block mb-1 font-semibold">فونت:</label>
              <select
                value={fontFamily}
                onChange={(e) => setFontFamily(e.target.value)}
                className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-1.5"
              >
                {FONT_CATALOG.map((f) => (
                  <option key={f.id} value={f.family}>
                    {f.family}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block mb-1">اندازه (pt):</label>
              <input
                type="number"
                min={8}
                max={48}
                value={fontSize}
                onChange={(e) => setFontSize(Number(e.target.value) || 12)}
                className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-1.5"
              />
            </div>
            <div>
              <label className="block mb-1">وزن:</label>
              <select
                value={fontWeight}
                onChange={(e) => setFontWeight(Number(e.target.value))}
                className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-1.5"
              >
                {[300, 400, 500, 600, 700, 800].map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block mb-1">رنگ متن:</label>
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="h-8 w-full cursor-pointer rounded border"
              />
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 dark:border-slate-700 px-4 py-2.5 bg-slate-50 dark:bg-slate-800/70">
          <button type="button" onClick={onClose} className="rounded border border-slate-300 px-3 py-1.5 text-xs">
            انصراف
          </button>
          <button
            type="button"
            onClick={() => {
              onSaveStyle({
                id: `custom_${Date.now()}`,
                name: labelFa,
                labelFa: labelFa.trim() || 'استایل جدید',
                baseTag,
                fontFamily,
                fontSize,
                fontWeight,
                color,
                lineHeight: 1.65,
                spaceBefore: 4,
                spaceAfter: 6,
              });
              onClose();
            }}
            className="rounded bg-[#2B579A] px-4 py-1.5 text-xs font-semibold text-white"
          >
            ذخیره استایل
          </button>
        </div>
      </div>
    </div>
  );
}
