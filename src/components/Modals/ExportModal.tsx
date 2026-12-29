'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileImage,
  FileText,
  Loader2,
  Printer,
  X,
} from 'lucide-react';
import {
  PAPER_DIMENSIONS_MM,
  type CustomFontRecord,
  type DocumentRecord,
  type ExportFormat,
} from '@/types/document';
import { sanitizeFileName } from '@/lib/persian';
import { FONT_CATALOG } from '@/lib/fonts';
import { saveBlobToDisk } from '@/lib/export/fileSave';
import type { ExportCompatibilityReport } from '@/types/document';

function collectUsedFontsLightweight(node: import('@tiptap/react').JSONContent | undefined, set: Set<string>): void {
  if (!node) return;
  if (Array.isArray(node.marks)) {
    for (const m of node.marks) {
      const ff = m.attrs?.fontFamily;
      if (typeof ff === 'string' && ff.trim()) {
        set.add(ff.replace(/['"]/g, '').split(',')[0].trim());
      }
    }
  }
  if (Array.isArray(node.content)) {
    for (const c of node.content) collectUsedFontsLightweight(c, set);
  }
}

function buildQuickCompatibilityReport(
  doc: DocumentRecord,
  customFonts: CustomFontRecord[]
): ExportCompatibilityReport {
  const fontSet = new Set<string>([doc.defaultPersianFont, doc.defaultEnglishFont]);
  if (doc.headerFooter.enabled) {
    fontSet.add(doc.headerFooter.header.fontFamily);
    fontSet.add(doc.headerFooter.footer.fontFamily);
  }
  collectUsedFontsLightweight(doc.content, fontSet);
  const usedFonts: ExportCompatibilityReport['usedFonts'] = [];
  const warnings: string[] = [];
  for (const family of fontSet) {
    if (!family) continue;
    const isCustom = customFonts.some((f) => f.family.toLowerCase() === family.toLowerCase());
    const catalog = FONT_CATALOG.find((f) => f.family.toLowerCase() === family.toLowerCase());
    if (isCustom) {
      usedFonts.push({
        family,
        status: 'custom-uploaded',
        embeddedInOutput: false,
        note: 'فونت آپلودشده توسط کاربر؛ نام فونت در بخش Complex Script ثبت می‌شود.',
      });
      warnings.push(`فونت سفارشی «${family}» برای نمایش یکسان در سیستم مقصد باید نصب باشد.`);
    } else if (catalog?.isLocalBundled) {
      usedFonts.push({
        family,
        status: 'bundled',
        embeddedInOutput: false,
        note: `فونت محلی (${catalog.license})؛ در DOCX در بخش Latin و Complex Script تعریف می‌شود.`,
      });
      if (catalog.category === 'persian') {
        warnings.push(`فونت فارسی «${family}» در DOCX ثبت شده است؛ در صورت نصب نبودن روی ویندوز مقصد، Word فونت فارسی جایگزین نمایش می‌دهد.`);
      }
    } else {
      usedFonts.push({
        family,
        status: 'system-or-alias',
        embeddedInOutput: false,
        note: 'فونت اداری کلاسیک؛ در بخش Complex Script فایل DOCX با نام اصلی ثبت می‌شود.',
      });
    }
  }
  return { usedFonts, warnings, preservedFeatures: [] };
}

const FORMAT_OPTIONS: Array<{
  id: ExportFormat;
  label: string;
  ext: string;
  desc: string;
  mime: string;
}> = [
  {
    id: 'docx',
    label: 'Microsoft Word (DOCX)',
    ext: 'docx',
    desc: 'فرمت استاندارد OOXML سازگار با Word ویندوز و مک',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
  {
    id: 'pdf',
    label: 'سند PDF (برداری و قابل جست‌وجو)',
    ext: 'pdf',
    desc: 'متن فارسی قابل انتخاب با تعبیه فونت واقعی',
    mime: 'application/pdf',
  },
  {
    id: 'png',
    label: 'تصویر PNG (بدون افت کیفیت)',
    ext: 'png',
    desc: 'خروجی تصویری دقیق صفحات برای چاپ یا اشتراک‌گذاری',
    mime: 'image/png',
  },
  {
    id: 'jpeg',
    label: 'تصویر JPEG (کم‌حجم)',
    ext: 'jpeg',
    desc: 'مناسب اشتراک‌گذاری سریع با تنظیم کیفیت',
    mime: 'image/jpeg',
  },
  {
    id: 'webp',
    label: 'تصویر WebP (وب بهینه)',
    ext: 'webp',
    desc: 'کیفیت بالا با حجم بسیار پایین',
    mime: 'image/webp',
  },
  {
    id: 'txt',
    label: 'متن ساده (TXT)',
    ext: 'txt',
    desc: 'خروجی یونیکد استاندارد UTF-8',
    mime: 'text/plain',
  },
  {
    id: 'html',
    label: 'صفحه وب (HTML)',
    ext: 'html',
    desc: 'فایل مستقل HTML با استایل کامل',
    mime: 'text/html',
  },
  {
    id: 'rtf',
    label: 'متن غنی (RTF)',
    ext: 'rtf',
    desc: 'سازگار با ویرایشگرهای اداری و TextEdit مک',
    mime: 'application/rtf',
  },
  {
    id: 'odt',
    label: 'OpenDocument (ODT)',
    ext: 'odt',
    desc: 'استاندارد LibreOffice Writer',
    mime: 'application/vnd.oasis.opendocument.text',
  },
];

export interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  doc: DocumentRecord;
  customFonts: CustomFontRecord[];
  defaultFormat: ExportFormat;
  timeZone: string;
  getEditorHtml: () => string;
  getPagesRootElement: () => HTMLElement | null;
  onFormatUsed: (format: ExportFormat) => void;
  onPrintFallback: () => void;
}

export default function ExportModal({
  open,
  onClose,
  doc,
  customFonts,
  defaultFormat,
  timeZone,
  getEditorHtml,
  getPagesRootElement,
  onFormatUsed,
  onPrintFallback,
}: ExportModalProps) {
  const [format, setFormat] = useState<ExportFormat>(defaultFormat);
  const [fileName, setFileName] = useState<string>(doc.title || 'سند جدید');
  const [imageQuality, setImageQuality] = useState<number>(0.92);
  const [imageDpiScale, setImageDpiScale] = useState<number>(2);
  const [imagePageMode, setImagePageMode] = useState<'all' | 'single'>('all');
  const [imageSinglePage, setImageSinglePage] = useState<number>(1);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const compatReport = useMemo(
    () => buildQuickCompatibilityReport(doc, customFonts),
    [doc, customFonts]
  );

  if (!open) return null;

  const currentOpt = FORMAT_OPTIONS.find((f) => f.id === format) ?? FORMAT_OPTIONS[0];
  const isImage = format === 'png' || format === 'jpeg' || format === 'webp';
  const finalPreviewName =
    isImage && imagePageMode === 'all' && doc.pageCount > 1
      ? sanitizeFileName(`${fileName}-pages`, 'zip')
      : sanitizeFileName(fileName, currentOpt.ext);

  const handleExport = async () => {
    setBusy(true);
    setErrorMsg(null);
    setStatusMsg('در حال تولید خروجی در مرورگر شما...');

    try {
      onFormatUsed(format);

      if (format === 'docx') {
        const { generateDocxBlob } = await import('@/lib/export/docxExport');
        const blob = await generateDocxBlob(doc, timeZone);
        const res = await saveBlobToDisk({
          blob,
          suggestedName: fileName,
          extension: 'docx',
          mimeType: currentOpt.mime,
          description: 'سند Microsoft Word',
        });
        setStatusMsg(`فایل «${res.savedFileName}» با موفقیت ذخیره شد.`);
      } else if (format === 'pdf') {
        const { generateVectorPdfBlob } = await import('@/lib/export/pdfExport');
        const blob = await generateVectorPdfBlob(doc, customFonts, timeZone);
        const res = await saveBlobToDisk({
          blob,
          suggestedName: fileName,
          extension: 'pdf',
          mimeType: currentOpt.mime,
          description: 'سند PDF',
        });
        setStatusMsg(`فایل PDF برداری و قابل جست‌وجو «${res.savedFileName}» با موفقیت ذخیره شد.`);
      } else if (isImage) {
        const rootEl = getPagesRootElement();
        if (!rootEl) {
          throw new Error('برای خروجی تصویر ابتدا به نمای صفحه‌بندی (Print Layout) بروید.');
        }
        const { exportDocumentAsImages } = await import('@/lib/export/imageExport');
        const basePaper = PAPER_DIMENSIONS_MM[doc.pageSetup.paperSize] ?? PAPER_DIMENSIONS_MM.A4;
        const wMm = doc.pageSetup.orientation === 'portrait' ? basePaper.width : basePaper.height;
        const hMm = doc.pageSetup.orientation === 'portrait' ? basePaper.height : basePaper.width;
        const res = await exportDocumentAsImages({
          rootElement: rootEl,
          baseFileName: fileName,
          format,
          quality: imageQuality,
          pixelRatio: imageDpiScale,
          pageMode: imagePageMode,
          pageIndex: imageSinglePage,
          pageWidthPx: Math.round((wMm * 96) / 25.4),
          pageHeightPx: Math.round((hMm * 96) / 25.4),
          totalPages: Math.max(1, doc.pageCount),
        });
        setStatusMsg(`خروجی تصویر (${res.fileCount} صفحه) با نام «${res.savedName}» ذخیره شد.`);
      } else if (format === 'txt') {
        const { generateTxtBlob } = await import('@/lib/export/otherExport');
        const blob = generateTxtBlob(doc);
        const res = await saveBlobToDisk({
          blob,
          suggestedName: fileName,
          extension: 'txt',
          mimeType: currentOpt.mime,
        });
        setStatusMsg(`فایل متنی «${res.savedFileName}» ذخیره شد.`);
      } else if (format === 'html') {
        const { generateHtmlBlob } = await import('@/lib/export/otherExport');
        const blob = generateHtmlBlob(doc, getEditorHtml());
        const res = await saveBlobToDisk({
          blob,
          suggestedName: fileName,
          extension: 'html',
          mimeType: currentOpt.mime,
        });
        setStatusMsg(`فایل HTML «${res.savedFileName}» ذخیره شد.`);
      } else if (format === 'rtf') {
        const { generateRtfBlob } = await import('@/lib/export/otherExport');
        const blob = generateRtfBlob(doc);
        const res = await saveBlobToDisk({
          blob,
          suggestedName: fileName,
          extension: 'rtf',
          mimeType: currentOpt.mime,
        });
        setStatusMsg(`فایل RTF «${res.savedFileName}» ذخیره شد.`);
      } else if (format === 'odt') {
        const { generateOdtBlob } = await import('@/lib/export/otherExport');
        const blob = await generateOdtBlob(doc);
        const res = await saveBlobToDisk({
          blob,
          suggestedName: fileName,
          extension: 'odt',
          mimeType: currentOpt.mime,
        });
        setStatusMsg(`فایل ODT «${res.savedFileName}» ذخیره شد.`);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setStatusMsg('ذخیره فایل توسط کاربر لغو شد.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'خطا در تولید فایل خروجی.');
        setStatusMsg(null);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4 backdrop-blur-xs">
      <div
        className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        dir="rtl"
      >
        {/* Header */}
        <div className="flex items-center justify-between bg-[#2B579A] px-4 py-3 text-white">
          <div className="flex items-center gap-2">
            <Download className="h-4 w-4" />
            <h2 className="text-sm font-semibold">خروجی گرفتن و دانلود فایل (Export)</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 hover:bg-white/15"
            aria-label="بستن"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* File Name Input */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              نام فایل خروجی (قابل ویرایش):
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                placeholder="نام فایل..."
                className="flex-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-[#2B579A] focus:outline-none focus:ring-1 focus:ring-[#2B579A]"
              />
              <span className="rounded border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-2.5 py-2 text-xs font-mono text-slate-600 dark:text-slate-300" dir="ltr">
                .{isImage && imagePageMode === 'all' && doc.pageCount > 1 ? 'zip' : currentOpt.ext}
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              نام نهایی فایل ذخیره: <span className="font-medium text-slate-700 dark:text-slate-300">{finalPreviewName}</span>
            </p>
          </div>

          {/* Format Selector Grid */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              فرمت خروجی:
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {FORMAT_OPTIONS.map((opt) => {
                const active = opt.id === format;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFormat(opt.id)}
                    className={`rounded-md border p-2.5 text-right transition-all ${
                      active
                        ? 'border-[#2B579A] bg-blue-50/80 dark:bg-blue-950/40 ring-1 ring-[#2B579A]'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-400 bg-white dark:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {opt.id === 'png' || opt.id === 'jpeg' || opt.id === 'webp' ? (
                        <FileImage className="h-3.5 w-3.5 text-[#2B579A]" />
                      ) : (
                        <FileText className="h-3.5 w-3.5 text-[#2B579A]" />
                      )}
                      <span>{opt.label}</span>
                    </div>
                    <p className="mt-1 text-[10.5px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Image-specific Options */}
          {isImage && (
            <div className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    محدوده صفحات:
                  </label>
                  <select
                    value={imagePageMode}
                    onChange={(e) => setImagePageMode(e.target.value as 'all' | 'single')}
                    className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs"
                  >
                    <option value="all">تمام صفحات ({doc.pageCount} صفحه)</option>
                    <option value="single">فقط یک صفحه مشخص</option>
                  </select>
                </div>

                {imagePageMode === 'single' && (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      شماره صفحه:
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, doc.pageCount)}
                      value={imageSinglePage}
                      onChange={(e) => setImageSinglePage(Number(e.target.value) || 1)}
                      className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    رزولوشن / کیفیت چاپ:
                  </label>
                  <select
                    value={imageDpiScale}
                    onChange={(e) => setImageDpiScale(Number(e.target.value))}
                    className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs"
                  >
                    <option value={1}>استاندارد صفحه (1x - 96 DPI)</option>
                    <option value={2}>کیفیت بالا (2x - 192 DPI)</option>
                    <option value={3}>کیفیت چاپ حرفه‌ای (3x - 288 DPI)</option>
                  </select>
                </div>
              </div>

              {format !== 'png' && (
                <div>
                  <label className="flex justify-between text-[11px] text-slate-700 dark:text-slate-300 mb-1">
                    <span>فشرده‌سازی / کیفیت تصویر:</span>
                    <span>{Math.round(imageQuality * 100)}%</span>
                  </label>
                  <input
                    type="range"
                    min={0.5}
                    max={1}
                    step={0.02}
                    value={imageQuality}
                    onChange={(e) => setImageQuality(Number(e.target.value))}
                    className="w-full accent-[#2B579A]"
                  />
                </div>
              )}
            </div>
          )}

          {/* DOCX Compatibility Report */}
          {format === 'docx' && (
            <div className="rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3 space-y-2.5 text-xs">
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                گزارش سازگاری فونت‌ها و عناصر در خروجی DOCX:
              </div>
              <div className="space-y-1">
                {compatReport.usedFonts.map((f) => (
                  <div
                    key={f.family}
                    className="flex flex-wrap items-center justify-between gap-1 rounded bg-white dark:bg-slate-900 px-2.5 py-1.5 border border-slate-200 dark:border-slate-700"
                  >
                    <span className="font-medium">{f.family}</span>
                    <span className="text-[11px] text-slate-500">{f.note}</span>
                  </div>
                ))}
              </div>
              {compatReport.warnings.length > 0 && (
                <div className="rounded border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 p-2.5 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    نکات سازگاری پیش از دریافت:
                  </div>
                  <ul className="list-disc pr-5 text-[11px] text-amber-900 dark:text-amber-200 space-y-0.5">
                    {compatReport.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* PDF Vector Info + Print-to-PDF alternative */}
          {format === 'pdf' && (
            <div className="rounded-md border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/30 p-3 text-xs space-y-2">
              <div className="flex items-start gap-2 text-blue-900 dark:text-blue-200">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
                <p className="leading-relaxed">
                  فایل PDF به‌صورت <strong>کاملاً برداری (Vector)</strong> با تعبیه فونت فارسی محلی (یا فونت TTF سفارشی شما) و قابلیت انتخاب و جست‌وجوی متن تولید می‌شود و سند به تصویر تبدیل نمی‌گردد.
                </p>
              </div>
              <div className="flex items-center justify-between border-t border-blue-200/70 dark:border-blue-800 pt-2">
                <span className="text-[11px] text-slate-600 dark:text-slate-300">
                  برای چاپ دقیق با موتور صفحه‌آرایی مرورگر (Save as PDF):
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPrintFallback();
                  }}
                  className="inline-flex items-center gap-1 rounded border border-[#2B579A] px-2.5 py-1 text-[11px] font-medium text-[#2B579A] hover:bg-blue-100/70"
                >
                  <Printer className="h-3.5 w-3.5" />
                  چاپ / PDF مرورگر
                </button>
              </div>
            </div>
          )}

          {statusMsg && (
            <div className="rounded border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-200">
              {statusMsg}
            </div>
          )}
          {errorMsg && (
            <div className="rounded border border-red-300 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-4 py-3">
          <span className="text-[11px] text-slate-500">
            پردازش کاملاً محلی در مرورگر • بدون ارسال به سرور
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-slate-300 dark:border-slate-600 px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              بستن
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 rounded bg-[#2B579A] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1E3F72] disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
              ذخیره و دریافت فایل
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
