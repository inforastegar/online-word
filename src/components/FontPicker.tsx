'use client';

import React, { useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, Upload, Sparkles } from 'lucide-react';
import type { CustomFontRecord } from '@/types/document';
import FloatingPopover from '@/components/ui/FloatingPopover';
import {
  FONT_CATALOG,
  WEIGHT_LABELS,
  buildCssFontStack,
  ensureFontLoaded,
  getAvailableWeightsForFont,
  parseFontFileFormat,
  registerCustomFontInBrowser,
} from '@/lib/fonts';
import { generateId, saveCustomFont } from '@/lib/storage';

export interface FontPickerProps {
  currentFont: string;
  currentWeight?: number;
  customFonts: CustomFontRecord[];
  onSelectFont: (family: string) => void;
  onSelectWeight?: (weight: number) => void;
  onSetDocPersianDefault?: (family: string) => void;
  onSetDocEnglishDefault?: (family: string) => void;
  onCustomFontAdded: (font: CustomFontRecord) => void;
  compact?: boolean;
}

export default function FontPicker({
  currentFont,
  currentWeight = 400,
  customFonts,
  onSelectFont,
  onSelectWeight,
  onSetDocPersianDefault,
  onSetDocEnglishDefault,
  onCustomFontAdded,
  compact = false,
}: FontPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'all' | 'persian' | 'classic' | 'english' | 'custom'>('all');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const triggerBtnRef = useRef<HTMLButtonElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const availableWeights = useMemo(
    () => getAvailableWeightsForFont(currentFont, customFonts),
    [currentFont, customFonts]
  );

  const filteredCatalog = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FONT_CATALOG.filter((item) => {
      if (tab === 'persian' && item.category !== 'persian') return false;
      if (tab === 'classic' && item.category !== 'classic-alias') return false;
      if (tab === 'english' && item.category !== 'english') return false;
      if (tab === 'custom') return false;
      if (!q) return true;
      return (
        item.family.toLowerCase().includes(q) ||
        item.displayNameFa.toLowerCase().includes(q) ||
        item.displayNameEn.toLowerCase().includes(q)
      );
    });
  }, [query, tab]);

  const filteredCustom = useMemo(() => {
    if (tab !== 'all' && tab !== 'custom') return [];
    const q = query.trim().toLowerCase();
    return customFonts.filter(
      (f) => !q || f.family.toLowerCase().includes(q) || f.displayName.toLowerCase().includes(q)
    );
  }, [customFonts, query, tab]);

  const handleUploadFont = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);

    const fmt = parseFontFileFormat(file.name);
    if (!fmt) {
      setUploadError('فقط فرمت‌های TTF، OTF، WOFF و WOFF2 پشتیبانی می‌شوند.');
      return;
    }

    try {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let bin = '';
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
      }
      const dataBase64 = btoa(bin);
      const rawName = file.name.replace(/\.(ttf|otf|woff2?)$/i, '').replace(/[_-]+/g, ' ').trim();
      const guessedWeight = /bold/i.test(rawName)
        ? 700
        : /light/i.test(rawName)
          ? 300
          : /medium/i.test(rawName)
            ? 500
            : /semibold/i.test(rawName)
              ? 600
              : /black/i.test(rawName)
                ? 900
                : 400;
      const cleanFamily = rawName.replace(/\s*(Regular|Bold|Light|Medium|SemiBold|Black|Thin)$/i, '').trim() || rawName;

      const record: CustomFontRecord = {
        id: generateId('font'),
        family: cleanFamily,
        displayName: cleanFamily,
        category: 'custom',
        weight: guessedWeight,
        style: /italic/i.test(rawName) ? 'italic' : 'normal',
        format: fmt,
        fileName: file.name,
        dataBase64,
        sizeBytes: file.size,
        addedAtIso: new Date().toISOString(),
      };

      await saveCustomFont(record);
      await registerCustomFontInBrowser(record);
      onCustomFontAdded(record);
      onSelectFont(record.family);
      setOpen(false);
    } catch {
      setUploadError('خطا در بارگذاری فونت. لطفاً از سالم بودن فایل مطمئن شوید.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="relative flex items-center gap-1">
      <button
        ref={triggerBtnRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="انتخاب فونت"
        onClick={() => setOpen((o) => !o)}
        className={`flex items-center justify-between gap-1 rounded-sm border border-[#BDBDBD] dark:border-slate-600 bg-white dark:bg-slate-800 px-2 text-xs text-slate-800 dark:text-slate-100 hover:border-[#2B579A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B579A] transition-colors ${
          compact ? 'h-7 w-28' : 'h-[24px] w-36'
        }`}
        title="انتخاب فونت (فارسی، انگلیسی یا فونت سفارشی محلی)"
      >
        <span className="truncate" style={{ fontFamily: buildCssFontStack(currentFont) }}>
          {currentFont}
        </span>
        <ChevronDown className={`h-3 w-3 shrink-0 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {onSelectWeight && !compact && (
        <select
          value={availableWeights.includes(currentWeight) ? currentWeight : availableWeights[0] ?? 400}
          onChange={(e) => onSelectWeight(Number(e.target.value))}
          title="وزن واقعی فونت"
          aria-label="انتخاب وزن فونت"
          className="h-[24px] w-16 rounded-sm border border-[#BDBDBD] dark:border-slate-600 bg-white dark:bg-slate-800 px-1 text-[11px] text-slate-800 dark:text-slate-100 focus:border-[#2B579A] focus:outline-none"
        >
          {availableWeights.map((w) => (
            <option key={w} value={w}>
              {w}
            </option>
          ))}
        </select>
      )}

      <FloatingPopover
        open={open}
        anchorRef={triggerBtnRef}
        onClose={() => setOpen(false)}
        align="right"
        minWidth={320}
        maxWidth={390}
        role="listbox"
        ariaLabel="فهرست فونت‌ها"
        className="overflow-hidden"
      >
          {/* Search & Tabs */}
          <div className="border-b border-slate-200 dark:border-slate-700 p-2 space-y-2 bg-slate-50 dark:bg-slate-800/70">
            <div className="relative">
              <Search className="pointer-events-none absolute right-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="جست‌وجوی نام فونت (مثلاً B Nazanin، Vazirmatn، Calibri)..."
                className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 py-1 pr-8 pl-2 text-xs focus:border-[#2B579A] focus:outline-none"
                autoFocus
              />
            </div>

            <div className="flex flex-wrap gap-1 text-[11px]">
              {(
                [
                  ['all', 'همه'],
                  ['persian', 'فارسی محلی'],
                  ['classic', 'اداری (B-Series)'],
                  ['english', 'انگلیسی'],
                  ['custom', `آپلودی (${customFonts.length})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`rounded px-2 py-0.5 transition-colors ${
                    tab === key
                      ? 'bg-[#2B579A] text-white'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Font List */}
          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {filteredCustom.map((cf) => {
              const active = cf.family.toLowerCase() === currentFont.toLowerCase();
              return (
                <div
                  key={cf.id}
                  onClick={() => {
                    onSelectFont(cf.family);
                    setOpen(false);
                  }}
                  className={`cursor-pointer px-3 py-2 hover:bg-blue-50/70 dark:hover:bg-slate-800 ${
                    active ? 'bg-blue-50 dark:bg-blue-950/40' : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1">
                      <Sparkles className="h-3 w-3 text-amber-500" />
                      {cf.displayName}
                    </span>
                    <span className="rounded bg-amber-100 dark:bg-amber-900/50 px-1.5 py-0.5 text-[10px] text-amber-800 dark:text-amber-200">
                      فونت محلی کاربر ({cf.weight})
                    </span>
                  </div>
                  <div
                    className="mt-1 truncate text-sm text-slate-700 dark:text-slate-300"
                    style={{ fontFamily: `'${cf.family}', Vazirmatn, sans-serif` }}
                  >
                    نمونه متن فارسی و English 12345
                  </div>
                </div>
              );
            })}

            {filteredCatalog.map((item) => {
              const active = item.family.toLowerCase() === currentFont.toLowerCase();
              return (
                <div
                  key={item.id}
                  onMouseEnter={() => ensureFontLoaded(item.family)}
                  onClick={() => {
                    ensureFontLoaded(item.family);
                    onSelectFont(item.family);
                    setOpen(false);
                  }}
                  className={`cursor-pointer px-3 py-2 hover:bg-blue-50/70 dark:hover:bg-slate-800 transition-colors ${
                    active ? 'bg-blue-50 dark:bg-blue-950/40' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {active && <Check className="h-3.5 w-3.5 text-[#2B579A] shrink-0" />}
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {item.displayNameFa}
                      </span>
                    </div>
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 text-[9.5px] ${
                        item.isLocalBundled
                          ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {item.isLocalBundled ? 'محلی در برنامه' : 'سیستمی / جایگزین'}
                    </span>
                  </div>

                  <div
                    className="mt-1 truncate text-sm text-slate-700 dark:text-slate-300"
                    style={{ fontFamily: buildCssFontStack(item.family) }}
                  >
                    {item.sampleText}
                  </div>

                  <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500">
                    <span>
                      وزن‌های واقعی:{' '}
                      {Array.from(new Set(item.weights.map((w) => w.weight))).join('، ')}
                    </span>
                    <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                      {item.category !== 'english' && onSetDocPersianDefault && (
                        <button
                          type="button"
                          onClick={() => {
                            ensureFontLoaded(item.family);
                            onSetDocPersianDefault(item.family);
                          }}
                          className="text-[#2B579A] hover:underline"
                        >
                          پیش‌فرض فارسی
                        </button>
                      )}
                      {item.category === 'english' && onSetDocEnglishDefault && (
                        <button
                          type="button"
                          onClick={() => {
                            ensureFontLoaded(item.family);
                            onSetDocEnglishDefault(item.family);
                          }}
                          className="text-[#2B579A] hover:underline"
                        >
                          پیش‌فرض انگلیسی
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {filteredCatalog.length === 0 && filteredCustom.length === 0 && (
              <div className="p-4 text-center text-xs text-slate-500">
                فونتی با این نام یافت نشد. می‌توانید فایل TTF/OTF/WOFF آن را از پایین اضافه کنید.
              </div>
            )}
          </div>

          {/* Local Custom Font Uploader */}
          <div className="border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 p-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".ttf,.otf,.woff,.woff2"
              onChange={handleUploadFont}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-1.5 rounded border border-dashed border-[#2B579A] bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-[#2B579A] hover:bg-blue-50 dark:hover:bg-slate-800"
            >
              <Upload className="h-3.5 w-3.5" />
              افزودن فونت سفارشی از دستگاه (مثلاً B Nazanin.ttf / B Titr.ttf)
            </button>
            <p className="mt-1 text-[10px] text-slate-500 text-center">
              فونت آپلودشده فقط در مرورگر همین دستگاه ذخیره می‌شود و به سرور ارسال نمی‌گردد.
            </p>
            {uploadError && <p className="mt-1 text-[10px] text-red-600 text-center">{uploadError}</p>}
          </div>

          {/* Weight legend tooltip */}
          {onSelectWeight && (
            <div className="border-t border-slate-200 dark:border-slate-700 px-3 py-1.5 bg-white dark:bg-slate-900 text-[10px] text-slate-500">
              وزن انتخاب‌شده فعلی: {WEIGHT_LABELS[currentWeight] ?? currentWeight}
            </div>
          )}
      </FloatingPopover>
    </div>
  );
}
