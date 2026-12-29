'use client';

import React, { useState } from 'react';
import { Image as ImageIcon, Trash2, X } from 'lucide-react';
import {
  DEFAULT_FOOTER_SLOT,
  DEFAULT_HEADER_SLOT,
  type HeaderFooterConfig,
  type HeaderFooterImageItem,
  type HeaderFooterSlotContent,
} from '@/types/document';
import { FONT_CATALOG } from '@/lib/fonts';
import { generateId } from '@/lib/storage';
import JalaliDateInput from '@/components/JalaliDateInput';

export interface HeaderFooterModalProps {
  open: boolean;
  initialTab: 'header' | 'footer';
  config: HeaderFooterConfig;
  headerDistance: number;
  footerDistance: number;
  timeZone: string;
  onSave: (
    nextConfig: HeaderFooterConfig,
    nextDistances: { headerDistance: number; footerDistance: number }
  ) => void;
  onClose: () => void;
}

type VariantKey = 'default' | 'first' | 'even';

export default function HeaderFooterModal({
  open,
  initialTab,
  config,
  headerDistance,
  footerDistance,
  timeZone,
  onSave,
  onClose,
}: HeaderFooterModalProps) {
  const [draft, setDraft] = useState<HeaderFooterConfig>(() => structuredClone(config));
  const [hDist, setHDist] = useState<number>(headerDistance);
  const [fDist, setFDist] = useState<number>(footerDistance);
  const [tab, setTab] = useState<'header' | 'footer'>(initialTab);
  const [variant, setVariant] = useState<VariantKey>('default');

  if (!open) return null;

  const getCurrentSlot = (): HeaderFooterSlotContent => {
    if (tab === 'header') {
      if (variant === 'first') return draft.firstPageHeader ?? { ...draft.header };
      if (variant === 'even') return draft.evenPageHeader ?? { ...draft.header };
      return draft.header;
    }
    if (variant === 'first') return draft.firstPageFooter ?? { ...draft.footer };
    if (variant === 'even') return draft.evenPageFooter ?? { ...draft.footer };
    return draft.footer;
  };

  const updateCurrentSlot = (patch: Partial<HeaderFooterSlotContent>) => {
    const updated = { ...getCurrentSlot(), ...patch };
    setDraft((prev) => {
      const next = { ...prev, enabled: true };
      if (tab === 'header') {
        if (variant === 'first') next.firstPageHeader = updated;
        else if (variant === 'even') next.evenPageHeader = updated;
        else next.header = updated;
      } else {
        if (variant === 'first') next.firstPageFooter = updated;
        else if (variant === 'even') next.evenPageFooter = updated;
        else next.footer = updated;
      }
      return next;
    });
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const dataUrl = reader.result;
        const img = new Image();
        img.onload = () => {
          const naturalRatio = img.height > 0 ? img.width / img.height : 4;
          const defaultW = Math.min(180, Math.max(25, Math.round((img.width * 25.4) / 96)));
          const defaultH = Math.max(8, Math.round((defaultW / naturalRatio) * 10) / 10);
          const existing = getCurrentSlot().images ?? [];
          const newItem: HeaderFooterImageItem = {
            id: generateId('hfimg'),
            dataUrl,
            widthMm: defaultW,
            heightMm: defaultH,
            align: 'center',
            positioning: 'inline',
          };
          updateCurrentSlot({ images: [...existing, newItem] });
        };
        img.src = dataUrl;
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const updateSlotImage = (id: string, patch: Partial<HeaderFooterImageItem>) => {
    const imgs = (getCurrentSlot().images ?? []).map((item) =>
      item.id === id ? { ...item, ...patch } : item
    );
    updateCurrentSlot({ images: imgs });
  };

  const removeSlotImage = (id: string) => {
    const imgs = (getCurrentSlot().images ?? []).filter((item) => item.id !== id);
    updateCurrentSlot({ images: imgs });
  };

  const slot = getCurrentSlot();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-xs">
      <div
        className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        dir="rtl"
      >
        {/* Header */}
        <div className="flex items-center justify-between bg-[#2B579A] px-4 py-3 text-white">
          <h2 className="text-sm font-semibold">مدیریت سربرگ و پابرگ (Header & Footer)</h2>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-white/15">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {/* Enable & Global Page Rules */}
          <div className="flex flex-wrap items-center gap-4 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3">
            <label className="flex items-center gap-2 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
                className="accent-[#2B579A]"
              />
              فعال‌سازی سربرگ و پابرگ در این سند
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.differentFirstPage}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    differentFirstPage: e.target.checked,
                    firstPageHeader: draft.firstPageHeader ?? { ...DEFAULT_HEADER_SLOT },
                    firstPageFooter: draft.firstPageFooter ?? { ...DEFAULT_FOOTER_SLOT },
                  })
                }
                className="accent-[#2B579A]"
              />
              صفحه اول متفاوت باشد
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.differentOddEven}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    differentOddEven: e.target.checked,
                    evenPageHeader: draft.evenPageHeader ?? { ...DEFAULT_HEADER_SLOT },
                    evenPageFooter: draft.evenPageFooter ?? { ...DEFAULT_FOOTER_SLOT },
                  })
                }
                className="accent-[#2B579A]"
              />
              صفحات زوج و فرد متفاوت باشند
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.linkToPrevious}
                onChange={(e) => setDraft({ ...draft, linkToPrevious: e.target.checked })}
                className="accent-[#2B579A]"
              />
              اتصال به بخش قبلی
            </label>
          </div>

          {/* Tabs: Header vs Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-2">
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setTab('header')}
                className={`rounded px-3 py-1.5 font-semibold ${
                  tab === 'header'
                    ? 'bg-[#2B579A] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                سربرگ (Header)
              </button>
              <button
                type="button"
                onClick={() => setTab('footer')}
                className={`rounded px-3 py-1.5 font-semibold ${
                  tab === 'footer'
                    ? 'bg-[#2B579A] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                پابرگ (Footer)
              </button>
            </div>

            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setVariant('default')}
                className={`rounded px-2.5 py-1 text-[11px] ${
                  variant === 'default'
                    ? 'bg-blue-100 text-[#2B579A] font-semibold'
                    : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                صفحات عادی / فرد
              </button>
              {draft.differentFirstPage && (
                <button
                  type="button"
                  onClick={() => setVariant('first')}
                  className={`rounded px-2.5 py-1 text-[11px] ${
                    variant === 'first'
                      ? 'bg-blue-100 text-[#2B579A] font-semibold'
                      : 'text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  صفحه اول
                </button>
              )}
              {draft.differentOddEven && (
                <button
                  type="button"
                  onClick={() => setVariant('even')}
                  className={`rounded px-2.5 py-1 text-[11px] ${
                    variant === 'even'
                      ? 'bg-blue-100 text-[#2B579A] font-semibold'
                      : 'text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  صفحات زوج
                </button>
              )}
            </div>
          </div>

          {/* 3-column Texts */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block mb-1 font-medium">متن سمت راست:</label>
              <input
                type="text"
                value={slot.rightText}
                onChange={(e) => updateCurrentSlot({ rightText: e.target.value })}
                placeholder="مثلاً نام سازمان یا عنوان..."
                className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block mb-1 font-medium">متن وسط:</label>
              <input
                type="text"
                value={slot.centerText}
                onChange={(e) => updateCurrentSlot({ centerText: e.target.value })}
                placeholder="مثلاً بسمه‌تعالی..."
                className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-1.5"
              />
            </div>
            <div>
              <label className="block mb-1 font-medium">متن سمت چپ:</label>
              <input
                type="text"
                value={slot.leftText}
                onChange={(e) => updateCurrentSlot({ leftText: e.target.value })}
                placeholder="مثلاً شماره نامه..."
                className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-1.5"
              />
            </div>
          </div>

          {/* Dynamic Fields: Page Number & Jalali Date (using @majidh1/jalalidatepicker!) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-md border border-slate-200 dark:border-slate-700 p-3">
            <div className="space-y-2">
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={slot.showPageNumber}
                  onChange={(e) => updateCurrentSlot({ showPageNumber: e.target.checked })}
                  className="accent-[#2B579A]"
                />
                نمایش شماره صفحه خودکار
              </label>
              {slot.showPageNumber && (
                <div className="flex flex-wrap items-center gap-3 pr-5">
                  <label className="flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={slot.showTotalPages}
                      onChange={(e) => updateCurrentSlot({ showTotalPages: e.target.checked })}
                      className="accent-[#2B579A]"
                    />
                    شامل تعداد کل صفحات (صفحه ۱ از ۳)
                  </label>
                  <select
                    value={slot.pageNumberPosition}
                    onChange={(e) =>
                      updateCurrentSlot({
                        pageNumberPosition: e.target.value as 'right' | 'center' | 'left',
                      })
                    }
                    className="rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-1"
                  >
                    <option value="right">جایگاه: راست</option>
                    <option value="center">جایگاه: وسط</option>
                    <option value="left">جایگاه: چپ</option>
                  </select>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={slot.showJalaliDate}
                  onChange={(e) => updateCurrentSlot({ showJalaliDate: e.target.checked })}
                  className="accent-[#2B579A]"
                />
                درج تاریخ شمسی (jalaliDatePicker)
              </label>
              {slot.showJalaliDate && (
                <div className="space-y-1.5 pr-5">
                  <JalaliDateInput
                    value={slot.jalaliDateValue || ''}
                    onChange={(jVal) => updateCurrentSlot({ jalaliDateValue: jVal })}
                    placeholder="خالی = تاریخ روز خودکار (تهران)"
                    timeZone={timeZone}
                  />
                  <select
                    value={slot.jalaliDatePosition}
                    onChange={(e) =>
                      updateCurrentSlot({
                        jalaliDatePosition: e.target.value as 'right' | 'center' | 'left',
                      })
                    }
                    className="rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-1"
                  >
                    <option value="right">جایگاه تاریخ: راست</option>
                    <option value="center">جایگاه تاریخ: وسط</option>
                    <option value="left">جایگاه تاریخ: چپ</option>
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Logo / Header-Footer Images & Styling */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded border border-slate-200 dark:border-slate-700 p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="font-semibold">تصاویر / لوگو {tab === 'header' ? 'سربرگ' : 'پابرگ'}:</div>
                <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#2B579A] px-2 py-1 text-[11px] font-medium text-[#2B579A] hover:bg-blue-50 dark:hover:bg-slate-800">
                  <ImageIcon className="h-3.5 w-3.5" />
                  افزودن تصویر
                  <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                </label>
              </div>

              {(slot.images ?? []).length > 0 ? (
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {(slot.images ?? []).map((img) => (
                    <div
                      key={img.id}
                      className="rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-2 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img.dataUrl}
                          alt="پیش‌نمایش"
                          className="h-8 max-w-[140px] object-contain rounded bg-white border border-slate-200"
                        />
                        <button
                          type="button"
                          onClick={() => removeSlotImage(img.id)}
                          className="rounded p-1 text-red-600 hover:bg-red-50"
                          title="حذف تصویر"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5 text-[10.5px]">
                        <div>
                          <label className="block text-slate-500">عرض (mm)</label>
                          <input
                            type="number"
                            min={5}
                            max={297}
                            step={0.5}
                            value={img.widthMm}
                            onChange={(e) =>
                              updateSlotImage(img.id, { widthMm: Number(e.target.value) || img.widthMm })
                            }
                            className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-1.5 py-0.5"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-500">ارتفاع (mm)</label>
                          <input
                            type="number"
                            min={5}
                            max={420}
                            step={0.5}
                            value={img.heightMm}
                            onChange={(e) =>
                              updateSlotImage(img.id, { heightMm: Number(e.target.value) || img.heightMm })
                            }
                            className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-1.5 py-0.5"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-500">تراز</label>
                          <select
                            value={img.align}
                            onChange={(e) =>
                              updateSlotImage(img.id, {
                                align: e.target.value as 'right' | 'center' | 'left',
                              })
                            }
                            className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-1 py-0.5"
                          >
                            <option value="right">راست</option>
                            <option value="center">وسط</option>
                            <option value="left">چپ</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[11px] text-slate-500">
                  تصاویر سربرگ یا پابرگ فایل‌های Word به‌صورت خودکار با ابعاد واقعی اینجا بارگذاری می‌شوند.
                </p>
              )}

              <label className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  checked={slot.showDivider}
                  onChange={(e) => updateCurrentSlot({ showDivider: e.target.checked })}
                  className="accent-[#2B579A]"
                />
                نمایش خط جداکننده
                {slot.showDivider && (
                  <input
                    type="color"
                    value={slot.dividerColor || '#cbd5e1'}
                    onChange={(e) => updateCurrentSlot({ dividerColor: e.target.value })}
                    className="h-5 w-7 cursor-pointer rounded border"
                  />
                )}
              </label>
            </div>

            <div className="rounded border border-slate-200 dark:border-slate-700 p-3 space-y-2">
              <div className="font-semibold">ظاهر و فاصله از لبه صفحه:</div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10.5px] text-slate-500">فونت:</label>
                  <select
                    value={slot.fontFamily}
                    onChange={(e) => updateCurrentSlot({ fontFamily: e.target.value })}
                    className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-1"
                  >
                    {FONT_CATALOG.map((f) => (
                      <option key={f.id} value={f.family}>
                        {f.family}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex gap-1.5">
                  <div className="flex-1">
                    <label className="block text-[10.5px] text-slate-500">اندازه (pt):</label>
                    <input
                      type="number"
                      min={7}
                      max={20}
                      value={slot.fontSize}
                      onChange={(e) => updateCurrentSlot({ fontSize: Number(e.target.value) || 9 })}
                      className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-1"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] text-slate-500">رنگ:</label>
                    <input
                      type="color"
                      value={slot.color || '#475569'}
                      onChange={(e) => updateCurrentSlot({ color: e.target.value })}
                      className="h-7 w-8 cursor-pointer rounded border"
                    />
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <div>
                  <label className="block text-[10.5px] text-slate-500">فاصله سربرگ از بالا (mm):</label>
                  <input
                    type="number"
                    min={4}
                    max={40}
                    step={0.5}
                    value={hDist}
                    onChange={(e) => setHDist(Number(e.target.value) || 12.5)}
                    className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-1"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] text-slate-500">فاصله پابرگ از پایین (mm):</label>
                  <input
                    type="number"
                    min={4}
                    max={40}
                    step={0.5}
                    value={fDist}
                    onChange={(e) => setFDist(Number(e.target.value) || 12.5)}
                    className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-1"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded border border-slate-300 dark:border-slate-600 px-3.5 py-1.5 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-700"
          >
            انصراف
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(draft, { headerDistance: hDist, footerDistance: fDist });
              onClose();
            }}
            className="rounded bg-[#2B579A] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#1E3F72]"
          >
            ذخیره در سند
          </button>
        </div>
      </div>
    </div>
  );
}
