'use client';

import React, { useMemo, useState } from 'react';
import {
  Clock,
  Copy,
  Edit3,
  FilePlus,
  FileText,
  FileUp,
  Grid,
  HardDrive,
  List as ListIcon,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type { AppSettings, DocumentRecord } from '@/types/document';
import { formatIsoToJalali } from '@/lib/jalali';
import { toPersianDigits } from '@/lib/persian';
import { PRIVACY_FULL_NOTICE } from '@/components/Modals/SettingsPrivacyModal';

export interface HomeDashboardProps {
  documents: DocumentRecord[];
  settings: AppSettings;
  storageAvailable: boolean;
  onCreateBlank: () => void;
  onCreateSample: () => void;
  onOpenDoc: (id: string) => void;
  onOpenImportModal: () => void;
  onRenameDoc: (id: string, newTitle: string) => Promise<void>;
  onDuplicateDoc: (id: string) => Promise<void>;
  onDeleteDoc: (id: string) => Promise<void>;
  onToggleTheme: () => void;
  onOpenSettings: (tab?: 'general' | 'privacy' | 'fonts') => void;
  onDismissPrivacyBanner: () => void;
  onDropFile: (file: File) => void;
}

export default function HomeDashboard({
  documents,
  settings,
  storageAvailable,
  onCreateBlank,
  onCreateSample,
  onOpenDoc,
  onOpenImportModal,
  onRenameDoc,
  onDuplicateDoc,
  onDeleteDoc,
  onToggleTheme,
  onOpenSettings,
  onDismissPrivacyBanner,
  onDropFile,
}: HomeDashboardProps) {
  const [search, setSearch] = useState('');
  const [viewType, setViewType] = useState<'grid' | 'list'>('grid');
  const [sortBy, setSortBy] = useState<'updated' | 'created' | 'name'>('updated');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = documents.filter(
      (d) =>
        !q ||
        d.title.toLowerCase().includes(q) ||
        (d.plainTextPreview || '').toLowerCase().includes(q)
    );

    return list.sort((a, b) => {
      if (sortBy === 'name') return a.title.localeCompare(b.title, 'fa');
      if (sortBy === 'created') return b.createdAtIso.localeCompare(a.createdAtIso);
      return b.updatedAtIso.localeCompare(a.updatedAtIso);
    });
  }, [documents, search, sortBy]);

  const recentDocs = useMemo(() => documents.slice(0, 4), [documents]);

  return (
    <div
      className="min-h-screen flex flex-col bg-[#F3F3F3] dark:bg-[#1B1C1E] text-slate-900 dark:text-slate-100"
      dir="rtl"
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        const f = e.dataTransfer.files?.[0];
        if (f) onDropFile(f);
      }}
    >
      {/* Top Word Blue App Header */}
      <header className="sticky top-0 z-30 bg-[#2B579A] text-white shadow-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded bg-white text-[#2B579A] font-black text-base shadow-xs">
              W
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold leading-tight">ورد آنلاین</h1>
              <p className="text-[10.5px] text-blue-100 hidden sm:block">
                واژه‌پرداز حرفه‌ای فارسی و انگلیسی • کاملاً محلی و بدون نیاز به ثبت‌نام
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => onOpenSettings('privacy')}
              className="hidden md:inline-flex items-center gap-1.5 rounded bg-white/10 px-2.5 py-1.5 text-xs hover:bg-white/20 transition-colors"
              title="مرکز حریم خصوصی و وضعیت ذخیره‌سازی محلی"
            >
              <HardDrive className="h-3.5 w-3.5 text-emerald-300" />
              <span>{storageAvailable ? 'ذخیره محلی فعال' : 'خطای حافظه محلی'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              className="rounded p-2 hover:bg-white/15 transition-colors"
              title={settings.theme === 'dark' ? 'تغییر به تم روشن' : 'تغییر به تم تاریک'}
              aria-label="تغییر تم"
            >
              {settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={() => onOpenSettings('general')}
              className="inline-flex items-center gap-1 rounded bg-white/10 px-2.5 py-1.5 text-xs font-medium hover:bg-white/20 transition-colors"
              title="تنظیمات و پشتیبان‌گیری"
            >
              <Settings className="h-4 w-4" />
              <span className="hidden sm:inline">تنظیمات</span>
            </button>
          </div>
        </div>
      </header>

      {/* Dismissible First-Run Short Privacy Notice */}
      {!settings.privacyNoticeDismissed && (
        <div className="border-b border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2 text-xs text-emerald-900 dark:text-emerald-200">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                حریم خصوصی شما حفظ می‌شود؛ اسناد و تنظیمات فقط روی همین دستگاه ذخیره می‌شوند.
              </span>
            </div>
            <button
              type="button"
              onClick={onDismissPrivacyBanner}
              className="rounded p-1 hover:bg-emerald-200/60 dark:hover:bg-emerald-900"
              aria-label="بستن پیام حریم خصوصی"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Drag & Drop Overlay */}
      {dragActive && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B579A]/85 backdrop-blur-xs text-white">
          <div className="rounded-xl border-2 border-dashed border-white p-10 text-center space-y-2">
            <FileUp className="mx-auto h-12 w-12" />
            <div className="text-lg font-bold">فایل DOCX یا متنی را اینجا رها کنید</div>
            <p className="text-xs text-blue-100">پردازش کاملاً محلی در مرورگر شما انجام می‌شود</p>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 space-y-6">
        {/* Quick Start Action Ribbon (Word Start Screen Feel) */}
        <section className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">
              شروع سریع و ایجاد سند جدید
            </h2>
            <span className="text-[11px] text-slate-500">
              بدون نیاز به حساب کاربری • پشتیبانی کامل از فونت‌های فارسی و خروجی DOCX / PDF
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={onCreateBlank}
              className="group flex items-center gap-3 rounded-lg border-2 border-[#2B579A] bg-[#2B579A] p-4 text-right text-white shadow-xs hover:bg-[#1E3F72] transition-all"
            >
              <div className="flex h-12 w-10 shrink-0 items-center justify-center rounded bg-white text-[#2B579A] shadow-xs group-hover:scale-105 transition-transform">
                <FilePlus className="h-6 w-6" />
              </div>
              <div>
                <div className="text-sm font-bold">ایجاد سند جدید (A4 فارسی)</div>
                <div className="mt-0.5 text-[11px] text-blue-100">
                  شروع فوری با صفحه استاندارد اداری و ذخیره خودکار
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenImportModal}
              className="group flex items-center gap-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-4 text-right hover:border-[#2B579A] hover:bg-blue-50/40 dark:hover:bg-slate-800 transition-all"
            >
              <div className="flex h-12 w-10 shrink-0 items-center justify-center rounded bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300">
                <FileUp className="h-6 w-6" />
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  باز کردن فایل Word از سیستم
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  ورود فایل‌های DOCX، TXT، RTF، HTML و ODT (یا Drag & Drop)
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onCreateSample}
              className="group flex items-center gap-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-4 text-right hover:border-[#2B579A] hover:bg-blue-50/40 dark:hover:bg-slate-800 transition-all"
            >
              <div className="flex h-12 w-10 shrink-0 items-center justify-center rounded bg-blue-100 dark:bg-blue-900/50 text-[#2B579A] dark:text-blue-300">
                <Sparkles className="h-6 w-6" />
              </div>
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  ایجاد نمونه نامه و گزارش فارسی
                </div>
                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  شامل جدول، متن ترکیبی فارسی/انگلیسی، سربرگ و شماره صفحه
                </div>
              </div>
            </button>
          </div>
        </section>

        {/* Recent Documents Quick Strip */}
        {recentDocs.length > 0 && !search && (
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
              <Clock className="h-3.5 w-3.5 text-[#2B579A]" />
              <span>اسناد اخیر</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {recentDocs.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onOpenDoc(d.id)}
                  className="flex items-center gap-3 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-right hover:border-[#2B579A] hover:shadow-xs transition-all"
                >
                  <div className="flex h-10 w-9 shrink-0 items-center justify-center rounded bg-blue-50 dark:bg-blue-950/60 text-[#2B579A]">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                      {d.title}
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-slate-500">
                      {formatIsoToJalali(d.updatedAtIso, {
                        timeZone: settings.timezone,
                        includeTime: true,
                      })}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Saved Local Documents Manager */}
        <section className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                اسناد ذخیره‌شده روی این دستگاه
              </h2>
              <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {toPersianDigits(String(documents.length))} سند
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              {/* Search */}
              <div className="relative flex-1 sm:w-64">
                <Search className="pointer-events-none absolute right-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="جست‌وجو میان اسناد..."
                  className="w-full rounded border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 py-1.5 pr-8 pl-3 text-xs focus:border-[#2B579A] focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
                />
              </div>

              {/* Sort */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'updated' | 'created' | 'name')}
                className="rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs"
              >
                <option value="updated">مرتب‌سازی: آخرین ویرایش</option>
                <option value="created">مرتب‌سازی: تاریخ ایجاد</option>
                <option value="name">مرتب‌سازی: نام سند</option>
              </select>

              {/* View Toggle */}
              <div className="flex rounded border border-slate-300 dark:border-slate-600 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setViewType('grid')}
                  className={`p-1.5 ${
                    viewType === 'grid'
                      ? 'bg-[#2B579A] text-white'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                  title="نمایش کارتی"
                >
                  <Grid className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewType('list')}
                  className={`p-1.5 ${
                    viewType === 'list'
                      ? 'bg-[#2B579A] text-white'
                      : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                  title="نمایش لیستی"
                >
                  <ListIcon className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {filteredDocs.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 py-12 text-center space-y-2">
              <FileText className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
              <div className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                {search ? 'هیچ سندی مطابق جست‌وجوی شما یافت نشد.' : 'هنوز سندی ایجاد نکرده‌اید.'}
              </div>
              <p className="text-xs text-slate-500">
                برای شروع روی «ایجاد سند جدید» کلیک کنید یا یک فایل DOCX را وارد نمایید.
              </p>
            </div>
          ) : viewType === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {filteredDocs.map((d) => (
                <div
                  key={d.id}
                  className="group flex flex-col justify-between rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 hover:border-[#2B579A] hover:shadow-sm transition-all overflow-hidden"
                >
                  {/* Mini Paper Preview */}
                  <div
                    onClick={() => onOpenDoc(d.id)}
                    className="cursor-pointer bg-white dark:bg-slate-900 p-4 border-b border-slate-200 dark:border-slate-700 h-32 overflow-hidden relative"
                  >
                    <div className="text-xs font-bold text-[#2B579A] mb-1 truncate">{d.title}</div>
                    <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400 line-clamp-4">
                      {d.plainTextPreview || 'سند خالی — برای شروع تایپ کلیک کنید...'}
                    </p>
                    <span className="absolute bottom-1.5 left-2 rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[9.5px] text-slate-500">
                      {d.pageSetup.paperSize} • {toPersianDigits(String(d.wordCount))} کلمه
                    </span>
                  </div>

                  {/* Card Footer */}
                  <div className="p-3 space-y-2">
                    {renamingId === d.id ? (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (renameVal.trim()) await onRenameDoc(d.id, renameVal.trim());
                          setRenamingId(null);
                        }}
                        className="flex gap-1"
                      >
                        <input
                          type="text"
                          value={renameVal}
                          onChange={(e) => setRenameVal(e.target.value)}
                          className="flex-1 rounded border border-[#2B579A] bg-white dark:bg-slate-900 px-2 py-0.5 text-xs"
                          autoFocus
                        />
                        <button
                          type="submit"
                          className="rounded bg-[#2B579A] px-2 py-0.5 text-[10.5px] text-white"
                        >
                          ثبت
                        </button>
                      </form>
                    ) : (
                      <div
                        onClick={() => onOpenDoc(d.id)}
                        className="cursor-pointer truncate text-xs font-bold text-slate-900 dark:text-slate-100 hover:text-[#2B579A]"
                      >
                        {d.title}
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[10.5px] text-slate-500">
                      <span>
                        ویرایش:{' '}
                        {formatIsoToJalali(d.updatedAtIso, {
                          timeZone: settings.timezone,
                          includeTime: true,
                        })}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingId(d.id);
                            setRenameVal(d.title);
                          }}
                          className="rounded p-1 hover:bg-slate-200 dark:hover:bg-slate-700"
                          title="تغییر نام"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDuplicateDoc(d.id)}
                          className="rounded p-1 hover:bg-slate-200 dark:hover:bg-slate-700"
                          title="ایجاد نسخه کپی"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(d.id)}
                          className="rounded p-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                          title="حذف سند"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {confirmDeleteId === d.id && (
                      <div className="flex items-center justify-between rounded bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 px-2 py-1 text-[11px]">
                        <span className="text-red-700 dark:text-red-300 font-medium">حذف شود؟</span>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await onDeleteDoc(d.id);
                              setConfirmDeleteId(null);
                            }}
                            className="rounded bg-red-600 px-2 py-0.5 text-white font-semibold"
                          >
                            بله
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded border border-slate-300 px-2 py-0.5 bg-white dark:bg-slate-800"
                          >
                            خیر
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-700 rounded-md border border-slate-200 dark:border-slate-700">
              {filteredDocs.map((d) => (
                <div
                  key={d.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                >
                  <div
                    onClick={() => onOpenDoc(d.id)}
                    className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer"
                  >
                    <FileText className="h-4 w-4 text-[#2B579A] shrink-0" />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold">{d.title}</div>
                      <div className="text-[10.5px] text-slate-500">
                        {d.pageSetup.paperSize} • {toPersianDigits(String(d.wordCount))} کلمه • آخرین ویرایش:{' '}
                        {formatIsoToJalali(d.updatedAtIso, {
                          timeZone: settings.timezone,
                          includeTime: true,
                        })}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingId(d.id);
                        setRenameVal(d.title);
                      }}
                      className="rounded p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700"
                      title="تغییر نام"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDuplicateDoc(d.id)}
                      className="rounded p-1.5 hover:bg-slate-200 dark:hover:bg-slate-700"
                      title="کپی"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (confirmDeleteId === d.id) {
                          await onDeleteDoc(d.id);
                          setConfirmDeleteId(null);
                        } else {
                          setConfirmDeleteId(d.id);
                        }
                      }}
                      className={`rounded px-2 py-1 text-xs ${
                        confirmDeleteId === d.id
                          ? 'bg-red-600 text-white font-semibold'
                          : 'text-red-600 hover:bg-red-50'
                      }`}
                    >
                      {confirmDeleteId === d.id ? 'تأیید حذف' : <Trash2 className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Full Honest Local-First Privacy Notice Footer */}
        <footer className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 text-xs text-slate-600 dark:text-slate-300 space-y-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-100">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              تضمین حریم خصوصی و ذخیره‌سازی کاملاً محلی
            </div>
            <button
              type="button"
              onClick={() => onOpenSettings('privacy')}
              className="text-[#2B579A] dark:text-blue-400 font-semibold hover:underline"
            >
              مدیریت پشتیبان‌گیری و حافظه محلی ←
            </button>
          </div>
          <p className="leading-6 text-[11.5px]">{PRIVACY_FULL_NOTICE}</p>
        </footer>
      </main>
    </div>
  );
}
