'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  HardDrive,
  ShieldCheck,
  Trash2,
  Upload,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { AppSettings, BackupPayload, CustomFontRecord, DigitMode, PaperSize } from '@/types/document';
import { FONT_CATALOG } from '@/lib/fonts';
import {
  clearAllLocalData,
  createFullBackup,
  deleteCustomFont,
  formatBytes,
  getStorageDiagnostics,
  requestPersistentStorage,
  restoreFromBackup,
  validateBackupPayload,
  type StorageDiagnostics,
} from '@/lib/storage';
import { saveBlobToDisk } from '@/lib/export/fileSave';
import { toPersianDigits } from '@/lib/persian';

export const PRIVACY_FULL_NOTICE =
  'تمامی اطلاعات شما به‌صورت محلی روی دستگاه خودتان ذخیره می‌شود. اسناد، نوشته‌ها و تنظیمات شما به سرور ارسال نمی‌شوند و هیچ حساب کاربری یا فضای ذخیره‌سازی ابری برای استفاده از ورد آنلاین نیاز نیست. به همین دلیل، اطلاعات شما در اختیار سرویس‌دهنده قرار نمی‌گیرد. توجه داشته باشید که با پاک کردن داده‌های مرورگر، حذف اطلاعات سایت یا تعویض دستگاه، ممکن است اطلاعات محلی از دست بروند؛ بنابراین توصیه می‌شود به‌صورت دوره‌ای از اسناد خود نسخه پشتیبان تهیه کنید.';

export interface SettingsPrivacyModalProps {
  open: boolean;
  initialTab?: 'general' | 'privacy' | 'fonts';
  settings: AppSettings;
  customFonts: CustomFontRecord[];
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onDataChanged: () => Promise<void>;
  onClose: () => void;
}

export default function SettingsPrivacyModal({
  open,
  initialTab = 'general',
  settings,
  customFonts,
  onUpdateSettings,
  onDataChanged,
  onClose,
}: SettingsPrivacyModalProps) {
  const [tab, setTab] = useState<'general' | 'privacy' | 'fonts'>(initialTab);
  const [diag, setDiag] = useState<StorageDiagnostics | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [pendingBackup, setPendingBackup] = useState<BackupPayload | null>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [wipeStep, setWipeStep] = useState<0 | 1 | 2>(0);
  const [wipeConfirmText, setWipeConfirmText] = useState('');
  const backupInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    if (!open) return;
    setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
    void getStorageDiagnostics().then(setDiag);
  }, [open]);

  if (!open) return null;

  const handleExportBackup = async () => {
    setErrorMsg(null);
    try {
      const payload = await createFullBackup(settings);
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const stamp = new Date().toISOString().slice(0, 10);
      const res = await saveBlobToDisk({
        blob,
        suggestedName: `word-online-backup-${stamp}`,
        extension: 'json',
        mimeType: 'application/json',
        description: 'نسخه پشتیبان کامل ورد آنلاین',
      });
      setStatusMsg(
        `نسخه پشتیبان کامل (${toPersianDigits(String(payload.documents.length))} سند و ${toPersianDigits(String(payload.customFonts.length))} فونت سفارشی) با نام «${res.savedFileName}» ذخیره شد.`
      );
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        setErrorMsg('خطا در تهیه نسخه پشتیبان.');
      }
    }
  };

  const handleSelectBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const validation = validateBackupPayload(parsed);
      if (!validation.valid || !validation.payload) {
        setErrorMsg(validation.error || 'فایل پشتیبان نامعتبر است.');
        setPendingBackup(null);
      } else {
        setPendingBackup(validation.payload);
      }
    } catch {
      setErrorMsg('فایل انتخاب‌شده JSON معتبر نیست.');
    } finally {
      if (backupInputRef.current) backupInputRef.current.value = '';
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingBackup) return;
    setErrorMsg(null);
    try {
      const res = await restoreFromBackup(pendingBackup, restoreMode);
      setPendingBackup(null);
      await onDataChanged();
      const freshDiag = await getStorageDiagnostics();
      setDiag(freshDiag);
      setStatusMsg(
        `بازیابی با موفقیت انجام شد: ${toPersianDigits(String(res.importedDocs))} سند و ${toPersianDigits(String(res.importedFonts))} فونت سفارشی بازیابی شدند.`
      );
    } catch {
      setErrorMsg('خطا هنگام بازیابی نسخه پشتیبان.');
    }
  };

  const handleRequestPersist = async () => {
    const granted = await requestPersistentStorage();
    const freshDiag = await getStorageDiagnostics();
    setDiag(freshDiag);
    if (granted) {
      setStatusMsg('حافظه پایدار (Persistent Storage) توسط مرورگر تأیید شد.');
    } else {
      setStatusMsg('مرورگر در حال حاضر مجوز حافظه پایدار را صادر نکرد؛ تهیه نسخه پشتیبان دوره‌ای توصیه می‌شود.');
    }
  };

  const handleWipeAll = async () => {
    if (wipeConfirmText.trim() !== 'حذف همه') {
      setErrorMsg('برای تأیید نهایی، دقیقاً عبارت «حذف همه» را تایپ کنید.');
      return;
    }
    await clearAllLocalData();
    setWipeStep(0);
    setWipeConfirmText('');
    await onDataChanged();
    const freshDiag = await getStorageDiagnostics();
    setDiag(freshDiag);
    setStatusMsg('تمامی اسناد، فونت‌های آپلودشده و تنظیمات محلی پاک‌سازی شدند.');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-xs">
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
        dir="rtl"
      >
        {/* Header */}
        <div className="flex items-center justify-between bg-[#2B579A] px-4 py-3 text-white">
          <h2 className="text-sm font-semibold">تنظیمات برنامه و مرکز حریم خصوصی محلی</h2>
          <button type="button" onClick={onClose} className="rounded p-1 hover:bg-white/15">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 pt-2 gap-1 text-xs">
          {(
            [
              ['general', 'تنظیمات عمومی و پیش‌فرض‌ها'],
              ['privacy', 'حریم خصوصی و اطلاعات محلی'],
              ['fonts', `فونت‌های سفارشی کاربر (${toPersianDigits(String(customFonts.length))})`],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`rounded-t px-3.5 py-2 font-semibold transition-colors ${
                tab === key
                  ? 'bg-white dark:bg-slate-900 text-[#2B579A] border border-b-0 border-slate-200 dark:border-slate-700'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {statusMsg && (
            <div className="rounded border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 px-3 py-2 text-emerald-800 dark:text-emerald-200">
              {statusMsg}
            </div>
          )}
          {errorMsg && (
            <div className="rounded border border-red-300 bg-red-50 dark:bg-red-950/30 px-3 py-2 text-red-700 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          {tab === 'general' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="font-semibold block">پوسته ظاهری (Theme):</label>
                <select
                  value={settings.theme}
                  onChange={(e) => onUpdateSettings({ theme: e.target.value as 'light' | 'dark' })}
                  className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2"
                >
                  <option value="light">روشن (کلاسیک Microsoft Word)</option>
                  <option value="dark">تاریک (Dark Mode)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold block">منطقه زمانی تقویم شمسی:</label>
                <select
                  value={settings.timezone}
                  onChange={(e) => onUpdateSettings({ timezone: e.target.value })}
                  className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2"
                >
                  <option value="Asia/Tehran">تهران — ایران (Asia/Tehran • پیش‌فرض)</option>
                  <option value="UTC">زمان جهانی (UTC)</option>
                  <option value="Europe/London">لندن (Europe/London)</option>
                  <option value="America/New_York">نیویورک (America/New_York)</option>
                  <option value="Asia/Dubai">دبی (Asia/Dubai)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold block">فونت پیش‌فرض فارسی اسناد جدید:</label>
                <select
                  value={settings.defaultPersianFont}
                  onChange={(e) => onUpdateSettings({ defaultPersianFont: e.target.value })}
                  className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2"
                >
                  {FONT_CATALOG.filter((f) => f.category !== 'english').map((f) => (
                    <option key={f.id} value={f.family}>
                      {f.displayNameFa}
                    </option>
                  ))}
                  {customFonts.map((cf) => (
                    <option key={cf.id} value={cf.family}>
                      {cf.displayName} (سفارشی)
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold block">فونت پیش‌فرض انگلیسی اسناد جدید:</label>
                <select
                  value={settings.defaultEnglishFont}
                  onChange={(e) => onUpdateSettings({ defaultEnglishFont: e.target.value })}
                  className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2"
                >
                  {FONT_CATALOG.filter((f) => f.category === 'english').map((f) => (
                    <option key={f.id} value={f.family}>
                      {f.displayNameFa}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold block">اندازه فونت پیش‌فرض (pt):</label>
                <input
                  type="number"
                  min={8}
                  max={36}
                  value={settings.defaultFontSize}
                  onChange={(e) => onUpdateSettings({ defaultFontSize: Number(e.target.value) || 12 })}
                  className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold block">حالت نمایش اعداد پیش‌فرض:</label>
                <select
                  value={settings.defaultDigitMode}
                  onChange={(e) => onUpdateSettings({ defaultDigitMode: e.target.value as DigitMode })}
                  className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2"
                >
                  <option value="persian">اعداد فارسی (۱۲۳۴۵۶۷۸۹۰)</option>
                  <option value="english">اعداد انگلیسی (1234567890)</option>
                  <option value="auto">مطابق تنظیمات متن / سیستم</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold block">اندازه کاغذ پیش‌فرض:</label>
                <select
                  value={settings.defaultPaperSize}
                  onChange={(e) => onUpdateSettings({ defaultPaperSize: e.target.value as PaperSize })}
                  className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2"
                >
                  <option value="A4">A4 (استاندارد اداری)</option>
                  <option value="A3">A3</option>
                  <option value="A5">A5</option>
                  <option value="Letter">Letter</option>
                  <option value="Legal">Legal</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="font-semibold block">جهت نوشتار پیش‌فرض:</label>
                <select
                  value={settings.defaultDirection}
                  onChange={(e) => onUpdateSettings({ defaultDirection: e.target.value as 'rtl' | 'ltr' })}
                  className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-3 py-2"
                >
                  <option value="rtl">راست‌به‌چپ (فارسی - RTL)</option>
                  <option value="ltr">چپ‌به‌راست (انگلیسی - LTR)</option>
                </select>
              </div>
            </div>
          )}

          {tab === 'privacy' && (
            <div className="space-y-4">
              {/* Official Privacy Notice */}
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 space-y-2">
                <div className="flex items-center gap-2 font-bold text-emerald-800 dark:text-emerald-300">
                  <ShieldCheck className="h-4 w-4" />
                  حریم خصوصی و ذخیره‌سازی کاملاً محلی
                </div>
                <p className="leading-6 text-slate-700 dark:text-slate-200">{PRIVACY_FULL_NOTICE}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  یادآوری فنی صادقانه: درخواست‌های شبکه فقط برای دریافت فایل‌های ثابت خود نرم‌افزار یا به‌روزرسانی نسخه برنامه انجام می‌شوند و هیچ ابزار ردیابی، تبلیغات یا Analytics در برنامه وجود ندارد.
                </p>
              </div>

              {/* Diagnostics Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-md border border-slate-200 dark:border-slate-700 p-3 space-y-1.5">
                  <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200">
                    <Database className="h-4 w-4 text-[#2B579A]" />
                    وضعیت دسترسی به IndexedDB و LocalStorage
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">پایگاه داده اسناد (IndexedDB):</span>
                    <span className={diag?.indexedDbAvailable ? 'text-emerald-600 font-semibold' : 'text-red-600 font-semibold'}>
                      {diag?.indexedDbAvailable ? 'فعال و در دسترس ✓' : 'غیرفعال / خطا'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">تنظیمات (LocalStorage):</span>
                    <span className={diag?.localStorageAvailable ? 'text-emerald-600 font-semibold' : 'text-red-600'}>
                      {diag?.localStorageAvailable ? 'فعال ✓' : 'غیرفعال'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">تعداد اسناد ذخیره‌شده:</span>
                    <span className="font-semibold">{toPersianDigits(String(diag?.documentCount ?? 0))} سند</span>
                  </div>
                </div>

                <div className="rounded-md border border-slate-200 dark:border-slate-700 p-3 space-y-1.5">
                  <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200">
                    <HardDrive className="h-4 w-4 text-[#2B579A]" />
                    وضعیت فضای ذخیره‌سازی و حالت آفلاین
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">فضای مصرف‌شده برآوردی:</span>
                    <span className="font-semibold">
                      {formatBytes(diag?.usageBytes ?? null)}
                      {diag?.quotaBytes ? ` از ${formatBytes(diag.quotaBytes)}` : ''}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">وضعیت اتصال و آفلاین:</span>
                    <span className="inline-flex items-center gap-1 font-semibold">
                      {isOnline ? (
                        <>
                          <Wifi className="h-3.5 w-3.5 text-emerald-600" /> آنلاین (کش آفلاین فعال)
                        </>
                      ) : (
                        <>
                          <WifiOff className="h-3.5 w-3.5 text-amber-600" /> آفلاین (عملکرد محلی فعال)
                        </>
                      )}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-slate-500">حافظه پایدار مرورگر:</span>
                    {diag?.persistentGranted ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                        <CheckCircle2 className="h-3.5 w-3.5" /> فعال
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={handleRequestPersist}
                        className="rounded border border-[#2B579A] px-2 py-0.5 text-[11px] text-[#2B579A] hover:bg-blue-50"
                      >
                        درخواست پایدارسازی حافظه
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Backup & Restore */}
              <div className="rounded-md border border-slate-200 dark:border-slate-700 p-3.5 space-y-3">
                <div className="font-bold text-slate-800 dark:text-slate-100">
                  تهیه و بازیابی نسخه پشتیبان کامل (Backup & Restore)
                </div>
                <p className="text-slate-600 dark:text-slate-400">
                  تمام اسناد، سربرگ‌ها، فونت‌های آپلودشده و تنظیمات برنامه را در یک فایل JSON ذخیره کنید و هر زمان خواستید روی همین دستگاه یا دستگاه دیگر بازیابی نمایید.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleExportBackup}
                    className="inline-flex items-center gap-1.5 rounded bg-[#2B579A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E3F72]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    تهیه نسخه پشتیبان کامل
                  </button>
                  <input
                    ref={backupInputRef}
                    type="file"
                    accept=".json"
                    onChange={handleSelectBackupFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => backupInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded border border-[#2B579A] px-3.5 py-2 text-xs font-semibold text-[#2B579A] hover:bg-blue-50 dark:hover:bg-slate-800"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    بازیابی از فایل پشتیبان
                  </button>
                </div>

                {/* Backup Preview & Merge/Replace Confirm */}
                {pendingBackup && (
                  <div className="rounded-md border border-blue-300 dark:border-blue-700 bg-blue-50/70 dark:bg-blue-950/30 p-3 space-y-2.5">
                    <div className="font-bold text-blue-900 dark:text-blue-200">
                      خلاصه محتوای فایل پشتیبان (آماده بازیابی):
                    </div>
                    <ul className="list-disc pr-5 space-y-0.5 text-slate-700 dark:text-slate-200">
                      <li>تاریخ تهیه نسخه پشتیبان: {pendingBackup.exportedAtJalali}</li>
                      <li>تعداد اسناد: {toPersianDigits(String(pendingBackup.documents.length))} سند</li>
                      <li>
                        تعداد فونت‌های سفارشی:{' '}
                        {toPersianDigits(String(pendingBackup.customFonts?.length ?? 0))} فونت
                      </li>
                    </ul>
                    <div className="flex flex-wrap gap-4 pt-1">
                      <label className="flex items-center gap-1.5 cursor-pointer font-medium">
                        <input
                          type="radio"
                          name="restoreMode"
                          checked={restoreMode === 'merge'}
                          onChange={() => setRestoreMode('merge')}
                          className="accent-[#2B579A]"
                        />
                        ادغام با اسناد فعلی (بدون بازنویسی اسناد موجود)
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer font-medium text-amber-800 dark:text-amber-300">
                        <input
                          type="radio"
                          name="restoreMode"
                          checked={restoreMode === 'replace'}
                          onChange={() => setRestoreMode('replace')}
                          className="accent-amber-600"
                        />
                        جایگزینی کامل (حذف اسناد فعلی و جایگزینی با پشتیبان)
                      </label>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleConfirmRestore}
                        className="rounded bg-emerald-600 px-3.5 py-1.5 font-semibold text-white hover:bg-emerald-700"
                      >
                        تأیید و اجرای بازیابی
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingBackup(null)}
                        className="rounded border border-slate-300 px-3 py-1.5 text-slate-700 hover:bg-white"
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Danger Zone: Multi-step Wipe */}
              <div className="rounded-md border border-red-200 dark:border-red-900 bg-red-50/50 dark:bg-red-950/20 p-3.5 space-y-2">
                <div className="flex items-center gap-2 font-bold text-red-700 dark:text-red-400">
                  <AlertTriangle className="h-4 w-4" />
                  پاک‌سازی کامل اطلاعات محلی
                </div>
                <p className="text-[11px] text-red-800/80 dark:text-red-300/90">
                  هشدار: پاک‌سازی داده‌های مرورگر، حذف اطلاعات سایت یا اجرای این گزینه باعث حذف دائمی تمامی اسناد و تنظیمات ذخیره‌شده روی این دستگاه می‌شود و در صورت نداشتن نسخه پشتیبان قابل بازگشت نیست.
                </p>

                {wipeStep === 0 && (
                  <button
                    type="button"
                    onClick={() => setWipeStep(1)}
                    className="inline-flex items-center gap-1.5 rounded border border-red-400 px-3 py-1.5 font-semibold text-red-700 hover:bg-red-100 dark:text-red-300 dark:hover:bg-red-900/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    پاک‌سازی اطلاعات محلی...
                  </button>
                )}

                {wipeStep === 1 && (
                  <div className="space-y-2 rounded border border-red-300 bg-white dark:bg-slate-900 p-2.5">
                    <p className="font-semibold text-red-700">
                      مرحله ۱ از ۲: آیا مطمئن هستید که پیش از حذف، نسخه پشتیبان تهیه کرده‌اید؟
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setWipeStep(2)}
                        className="rounded bg-red-600 px-3 py-1 text-white font-semibold"
                      >
                        بله، ادامه به تأیید نهایی
                      </button>
                      <button
                        type="button"
                        onClick={() => setWipeStep(0)}
                        className="rounded border border-slate-300 px-3 py-1"
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                )}

                {wipeStep === 2 && (
                  <div className="space-y-2 rounded border border-red-400 bg-white dark:bg-slate-900 p-2.5">
                    <p className="font-semibold text-red-700">
                      مرحله ۲ از ۲: برای حذف دائمی همه اسناد، عبارت «حذف همه» را وارد کنید:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={wipeConfirmText}
                        onChange={(e) => setWipeConfirmText(e.target.value)}
                        placeholder="حذف همه"
                        className="rounded border border-red-300 px-2.5 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleWipeAll}
                        className="rounded bg-red-700 px-3 py-1 text-white font-semibold"
                      >
                        تأیید و حذف کامل
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setWipeStep(0);
                          setWipeConfirmText('');
                        }}
                        className="rounded border border-slate-300 px-3 py-1"
                      >
                        لغو
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'fonts' && (
            <div className="space-y-3">
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                فونت‌های دارای مجوز آزاد (Vazirmatn، Sahel، Shabnam، Samim، Amiri، Noto Naskh، Lalezar، Carlito/Calibri، Arimo/Arial، Tinos/Times New Roman، Caladea/Cambria و غیره) به‌صورت محلی در برنامه قرار دارند. اگر فایل قانونی فونت‌های اداری مانند <strong>B Nazanin</strong>، <strong>B Titr</strong> یا <strong>B Zar</strong> را روی مک یا ویندوز خود دارید، می‌توانید از پنل انتخاب فونت در نوار Ribbon آن‌ها را بارگذاری کنید تا به‌صورت کاملاً محلی در همین مرورگر نگهداری شوند.
              </p>

              {customFonts.length === 0 ? (
                <div className="rounded border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-slate-500">
                  هنوز فونت سفارشی بارگذاری نکرده‌اید. از منوی انتخاب فونت در نوار ابزار می‌توانید فایل TTF/OTF/WOFF اضافه کنید.
                </div>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-700 rounded border border-slate-200 dark:border-slate-700">
                  {customFonts.map((f) => (
                    <div key={f.id} className="flex items-center justify-between p-3">
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {f.displayName} ({f.weight})
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {f.fileName} • {formatBytes(f.sizeBytes)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteCustomFont(f.id);
                          await onDataChanged();
                        }}
                        className="rounded p-1.5 text-red-600 hover:bg-red-50"
                        title="حذف فونت از حافظه محلی"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded bg-[#2B579A] px-5 py-1.5 text-xs font-semibold text-white hover:bg-[#1E3F72]"
          >
            بستن
          </button>
        </div>
      </div>
    </div>
  );
}
