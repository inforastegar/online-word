'use client';

import React, { useEffect, useState } from 'react';
import { Download, RefreshCw, WifiOff, X } from 'lucide-react';
import { withBasePath } from '@/lib/assetPath';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function PwaManager() {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissedInstall, setDismissedInstall] = useState(false);
  const [updateReady, setUpdateReady] = useState(false);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setOffline(!navigator.onLine);

    const onOnline = () => setOffline(false);
    const onOffline = () => setOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    // Register local Service Worker for offline caching & PWA
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register(withBasePath('/sw.js'))
        .then((reg) => {
          reg.addEventListener('updatefound', () => {
            const newWorker = reg.installing;
            if (!newWorker) return;
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                setUpdateReady(true);
              }
            });
          });
        })
        .catch((err) => {
          console.warn('ServiceWorker registration skipped:', err);
        });
    }

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallPrompt(null);
    }
  };

  return (
    <div className="fixed bottom-9 left-3 z-40 flex flex-col gap-2 max-w-xs" dir="rtl">
      {offline && (
        <div className="flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 dark:bg-amber-950/90 px-3 py-2 text-xs text-amber-900 dark:text-amber-100 shadow-lg">
          <WifiOff className="h-4 w-4 shrink-0 text-amber-600" />
          <span>حالت آفلاین فعال است؛ تمام تغییرات محلی ذخیره می‌شوند.</span>
        </div>
      )}

      {updateReady && (
        <div className="flex items-center justify-between gap-2 rounded-md border border-blue-300 bg-white dark:bg-slate-900 px-3 py-2 text-xs shadow-lg">
          <span className="text-slate-800 dark:text-slate-100">
            نسخه جدید ورد آنلاین آماده است (اسناد شما حفظ می‌شوند).
          </span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex shrink-0 items-center gap-1 rounded bg-[#2B579A] px-2.5 py-1 text-[11px] font-semibold text-white"
          >
            <RefreshCw className="h-3 w-3" />
            به‌روزرسانی
          </button>
        </div>
      )}

      {installPrompt && !dismissedInstall && (
        <div className="flex items-center gap-2 rounded-md border border-[#2B579A]/40 bg-white dark:bg-slate-900 px-3 py-2 text-xs shadow-xl">
          <Download className="h-4 w-4 shrink-0 text-[#2B579A]" />
          <span className="flex-1 text-slate-800 dark:text-slate-100">
            نصب «ورد آنلاین» به‌عنوان اپلیکیشن (آفلاین)
          </span>
          <button
            type="button"
            onClick={handleInstall}
            className="rounded bg-[#2B579A] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#1E3F72]"
          >
            نصب
          </button>
          <button
            type="button"
            onClick={() => setDismissedInstall(true)}
            className="p-0.5 text-slate-400 hover:text-slate-600"
            aria-label="بستن"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
