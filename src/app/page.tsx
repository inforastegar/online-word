'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_APP_SETTINGS,
  type AppSettings,
  type CustomFontRecord,
  type DocumentRecord,
  type ImportReport,
} from '@/types/document';
import {
  createBlankDocument,
  createSampleOfficialDocument,
  deleteDocument,
  duplicateDocument,
  getDocumentById,
  isIndexedDBAvailable,
  listCustomFonts,
  listDocuments,
  loadSettings,
  requestPersistentStorage,
  saveDocument,
  saveSettings,
} from '@/lib/storage';
import { ensureFontLoaded, registerCustomFontInBrowser } from '@/lib/fonts';
import HomeDashboard from '@/components/HomeDashboard';
import EditorShell from '@/components/EditorShell';
import SettingsPrivacyModal from '@/components/Modals/SettingsPrivacyModal';
import { ImportDocumentModal } from '@/components/Modals/EditorDialogs';
import PwaManager from '@/components/PwaManager';

export default function WordOnlineSpaPage() {
  const [hydrated, setHydrated] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [customFonts, setCustomFonts] = useState<CustomFontRecord[]>([]);
  const [activeDoc, setActiveDoc] = useState<DocumentRecord | null>(null);
  const [storageAvailable, setStorageAvailable] = useState(true);
  const [settingsModal, setSettingsModal] = useState<{
    open: boolean;
    tab: 'general' | 'privacy' | 'fonts';
  }>({ open: false, tab: 'general' });
  const [homeImportOpen, setHomeImportOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 4000);
  }, []);

  const refreshLocalData = useCallback(async () => {
    const loadedSettings = loadSettings();
    setSettings(loadedSettings);
    if (!isIndexedDBAvailable()) {
      setStorageAvailable(false);
      return;
    }
    try {
      const [docs, fonts] = await Promise.all([listDocuments(), listCustomFonts()]);
      setDocuments(docs);
      setCustomFonts(fonts);
      setStorageAvailable(true);
      for (const f of fonts) {
        void registerCustomFontInBrowser(f);
      }
    } catch {
      setStorageAvailable(false);
    }
  }, []);

  // Initial client boot: load LocalStorage settings, IndexedDB docs & custom fonts, check URL hash
  useEffect(() => {
    const init = async () => {
      const loadedSettings = loadSettings();
      setSettings(loadedSettings);
      ensureFontLoaded(loadedSettings.defaultPersianFont);
      ensureFontLoaded(loadedSettings.defaultEnglishFont);

      if (isIndexedDBAvailable()) {
        try {
          const [docs, fonts] = await Promise.all([listDocuments(), listCustomFonts()]);
          setDocuments(docs);
          setCustomFonts(fonts);
          for (const f of fonts) {
            void registerCustomFontInBrowser(f);
          }

          // Check URL hash #doc=<id> for seamless SPA deep-link without server rewrites
          const hashMatch = window.location.hash.match(/^#doc=(.+)$/);
          if (hashMatch?.[1]) {
            const found = docs.find((d) => d.id === hashMatch[1]) || (await getDocumentById(hashMatch[1]));
            if (found) setActiveDoc(found);
          }
          void requestPersistentStorage();
        } catch {
          setStorageAvailable(false);
        }
      } else {
        setStorageAvailable(false);
      }
      setHydrated(true);
    };
    void init();
  }, []);

  // Sync dark/light theme class on <html>
  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    if (settings.theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [settings.theme, hydrated]);

  // Keep URL hash synced with open document (SPA navigation without reload)
  useEffect(() => {
    if (!hydrated) return;
    if (activeDoc) {
      if (window.location.hash !== `#doc=${activeDoc.id}`) {
        window.history.replaceState(null, '', `#doc=${activeDoc.id}`);
      }
    } else if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, [activeDoc, hydrated]);

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      return next;
    });
  }, []);

  const handleCreateBlank = async () => {
    const fresh = createBlankDocument(settings);
    try {
      await saveDocument(fresh);
      setDocuments((prev) => [fresh, ...prev]);
    } catch {
      showToast('هشدار: ذخیره در حافظه محلی با خطا مواجه شد.');
    }
    setActiveDoc(fresh);
  };

  const handleCreateSample = async () => {
    const sample = createSampleOfficialDocument(settings);
    try {
      await saveDocument(sample);
      setDocuments((prev) => [sample, ...prev]);
    } catch {
      showToast('هشدار: ذخیره نمونه در حافظه محلی با خطا مواجه شد.');
    }
    setActiveDoc(sample);
  };

  const handleOpenDoc = async (id: string) => {
    const fresh = (await getDocumentById(id)) || documents.find((d) => d.id === id);
    if (fresh) setActiveDoc(fresh);
  };

  const handleDocPersisted = useCallback((saved: DocumentRecord) => {
    setDocuments((prev) => {
      const exists = prev.some((d) => d.id === saved.id);
      const next = exists ? prev.map((d) => (d.id === saved.id ? saved : d)) : [saved, ...prev];
      return next.sort((a, b) => b.updatedAtIso.localeCompare(a.updatedAtIso));
    });
  }, []);

  const handleImportedDoc = async (imported: DocumentRecord, report: ImportReport) => {
    await saveDocument(imported);
    handleDocPersisted(imported);
    setActiveDoc(imported);
    showToast(`سند «${report.importedTitle}» با موفقیت وارد و محلی ذخیره شد.`);
  };

  const handleHomeDropFile = async (file: File) => {
    try {
      const { importDocumentFile } = await import('@/lib/import/importManager');
      const res = await importDocumentFile(file, settings);
      await handleImportedDoc(res.doc, res.report);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در وارد کردن فایل.');
    }
  };

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F3F3F3] text-slate-700" dir="rtl">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-[#2B579A] text-white font-black text-xl shadow">
            W
          </div>
          <div className="text-sm font-bold text-[#2B579A]">ورد آنلاین</div>
          <div className="text-xs text-slate-500">در حال بارگذاری اسناد محلی...</div>
        </div>
      </div>
    );
  }

  return (
    <>
      {activeDoc ? (
        <EditorShell
          initialDoc={activeDoc}
          settings={settings}
          customFonts={customFonts}
          onUpdateSettings={handleUpdateSettings}
          onDocPersisted={handleDocPersisted}
          onCustomFontAdded={(f) => setCustomFonts((prev) => [...prev, f])}
          onBackHome={() => {
            setActiveDoc(null);
            void refreshLocalData();
          }}
          onCreateNewDoc={() => void handleCreateBlank()}
          onImportedDoc={(d, r) => void handleImportedDoc(d, r)}
          onOpenSettings={(tab = 'general') => setSettingsModal({ open: true, tab })}
        />
      ) : (
        <HomeDashboard
          documents={documents}
          settings={settings}
          storageAvailable={storageAvailable}
          onCreateBlank={() => void handleCreateBlank()}
          onCreateSample={() => void handleCreateSample()}
          onOpenDoc={(id) => void handleOpenDoc(id)}
          onOpenImportModal={() => setHomeImportOpen(true)}
          onRenameDoc={async (id, newTitle) => {
            const target = documents.find((d) => d.id === id);
            if (!target) return;
            const updated = { ...target, title: newTitle, updatedAtIso: new Date().toISOString() };
            await saveDocument(updated);
            handleDocPersisted(updated);
          }}
          onDuplicateDoc={async (id) => {
            const copy = await duplicateDocument(id);
            if (copy) {
              handleDocPersisted(copy);
              showToast(`نسخه کپی «${copy.title}» ایجاد شد.`);
            }
          }}
          onDeleteDoc={async (id) => {
            await deleteDocument(id);
            setDocuments((prev) => prev.filter((d) => d.id !== id));
            showToast('سند با موفقیت حذف شد.');
          }}
          onToggleTheme={() =>
            handleUpdateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
          }
          onOpenSettings={(tab = 'general') => setSettingsModal({ open: true, tab })}
          onDismissPrivacyBanner={() => handleUpdateSettings({ privacyNoticeDismissed: true })}
          onDropFile={(f) => void handleHomeDropFile(f)}
        />
      )}

      <SettingsPrivacyModal
        open={settingsModal.open}
        initialTab={settingsModal.tab}
        settings={settings}
        customFonts={customFonts}
        onUpdateSettings={handleUpdateSettings}
        onDataChanged={async () => {
          await refreshLocalData();
          if (activeDoc) {
            const stillExists = await getDocumentById(activeDoc.id);
            if (!stillExists) setActiveDoc(null);
          }
        }}
        onClose={() => setSettingsModal({ ...settingsModal, open: false })}
      />

      <ImportDocumentModal
        open={homeImportOpen}
        settings={settings}
        onImported={(d, r) => void handleImportedDoc(d, r)}
        onClose={() => setHomeImportOpen(false)}
      />

      <PwaManager />

      {toastMsg && (
        <div
          className="fixed top-12 left-1/2 z-50 -translate-x-1/2 rounded-md bg-slate-900/95 px-4 py-2 text-xs font-medium text-white shadow-xl"
          dir="rtl"
        >
          {toastMsg}
        </div>
      )}
    </>
  );
}
