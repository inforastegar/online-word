'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useEditor, type JSONContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import TextStyle from '@tiptap/extension-text-style';
import FontFamily from '@tiptap/extension-font-family';
import Color from '@tiptap/extension-color';
import Highlight from '@tiptap/extension-highlight';
import UnderlineExt from '@tiptap/extension-underline';
import SubscriptExt from '@tiptap/extension-subscript';
import SuperscriptExt from '@tiptap/extension-superscript';
import TextAlign from '@tiptap/extension-text-align';
import LinkExt from '@tiptap/extension-link';
import TableExt from '@tiptap/extension-table';
import TableRowExt from '@tiptap/extension-table-row';
import Placeholder from '@tiptap/extension-placeholder';
import CharacterCount from '@tiptap/extension-character-count';
import {
  AlertCircle,
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowRight,
  Bold,
  BookOpen,
  Check,
  ChevronDown,
  Download,
  FilePlus,
  FileText,
  FileUp,
  Home,
  Italic,
  Lightbulb,
  Loader2,
  MessageSquare,
  Minus,
  Moon,
  Plus,
  Printer,
  Redo2,
  Save,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  SpellCheck,
  Sun,
  Trash2,
  Underline,
  Undo2,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  CustomFontRecord,
  CustomStyleDefinition,
  DigitMode,
  DocumentRecord,
  ExportFormat,
  ImportReport,
  PageDisplayMode,
  SaveStatus,
  ViewMode,
} from '@/types/document';
import {
  BookmarkNode,
  CommentMark,
  DynamicField,
  EnhancedTableCell,
  EnhancedTableHeader,
  FontSize,
  FontWeight,
  FootnoteRef,
  LetterSpacing,
  MathNode,
  PageBreak,
  ParagraphFormatting,
  ResizableImage,
  SearchHighlight,
  SectionBreak,
  ShapeNode,
  TableOfContentsNode,
  TextBoxNode,
  searchPluginKey,
} from '@/lib/editor/extensions';
import RibbonToolbar, { type RibbonTabKey } from '@/components/RibbonToolbar';
import FloatingPopover from '@/components/ui/FloatingPopover';
import PaginatedWorkspace from '@/components/PaginatedWorkspace';
import ExportModal from '@/components/Modals/ExportModal';
import HeaderFooterModal from '@/components/Modals/HeaderFooterModal';
import {
  DateInsertModal,
  HyperlinkModal,
  ImportDocumentModal,
  MathFormulaModal,
  PageSetupModal,
  SpecialCharsModal,
  StyleEditorModal,
} from '@/components/Modals/EditorDialogs';
import {
  analyzePersianTextIssues,
  applyDigitMode,
  computeTextStats,
  fixPersianHalfSpaces,
  normalizePersianCharacters,
  toPersianDigits,
} from '@/lib/persian';
import { ensureFontLoaded } from '@/lib/fonts';
import { formatIsoToJalali } from '@/lib/jalali';
import { generateId, saveDocument } from '@/lib/storage';

export interface EditorShellProps {
  initialDoc: DocumentRecord;
  settings: AppSettings;
  customFonts: CustomFontRecord[];
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onDocPersisted: (doc: DocumentRecord) => void;
  onCustomFontAdded: (font: CustomFontRecord) => void;
  onBackHome: () => void;
  onCreateNewDoc: () => void;
  onImportedDoc: (doc: DocumentRecord, report: ImportReport) => void;
  onOpenSettings: (tab?: 'general' | 'privacy' | 'fonts') => void;
}

const RIBBON_TABS: Array<{ id: RibbonTabKey; label: string }> = [
  { id: 'home', label: 'خانه' },
  { id: 'insert', label: 'درج' },
  { id: 'layout', label: 'چیدمان' },
  { id: 'references', label: 'مراجع' },
  { id: 'review', label: 'بازبینی' },
  { id: 'view', label: 'نما' },
];

function transformJsonText(node: JSONContent, fn: (s: string) => string): JSONContent {
  if (node.type === 'text' && typeof node.text === 'string') {
    return { ...node, text: fn(node.text) };
  }
  if (Array.isArray(node.content)) {
    return { ...node, content: node.content.map((c) => transformJsonText(c, fn)) };
  }
  return node;
}

export default function EditorShell({
  initialDoc,
  settings,
  customFonts,
  onUpdateSettings,
  onDocPersisted,
  onCustomFontAdded,
  onBackHome,
  onCreateNewDoc,
  onImportedDoc,
  onOpenSettings,
}: EditorShellProps) {
  const [doc, setDoc] = useState<DocumentRecord>(initialDoc);
  const docRef = useRef<DocumentRecord>(initialDoc);
  const [activeTab, setActiveTab] = useState<RibbonTabKey>('home');
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [saveErrorDetail, setSaveErrorDetail] = useState<string | null>(null);
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [tellMeQuery, setTellMeQuery] = useState('');
  const [tellMeOpen, setTellMeOpen] = useState(false);
  const [mobileRibbonOpen, setMobileRibbonOpen] = useState(false);
  const fileBtnRef = useRef<HTMLButtonElement>(null);
  const tellMeInputRef = useRef<HTMLInputElement>(null);

  // Modals state
  const [exportOpen, setExportOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [hfModal, setHfModal] = useState<{ open: boolean; tab: 'header' | 'footer' }>({
    open: false,
    tab: 'header',
  });
  const [dateModalOpen, setDateModalOpen] = useState(false);
  const [pageSetupOpen, setPageSetupOpen] = useState(false);
  const [hyperlinkOpen, setHyperlinkOpen] = useState(false);
  const [specialCharsOpen, setSpecialCharsOpen] = useState(false);
  const [mathOpen, setMathOpen] = useState(false);
  const [styleEditorOpen, setStyleEditorOpen] = useState(false);

  // Side panels
  const [sidePanel, setSidePanel] = useState<'none' | 'find' | 'comments' | 'spell'>('none');
  const [findTerm, setFindTerm] = useState('');
  const [replaceTerm, setReplaceTerm] = useState('');
  const [matchCase, setMatchCase] = useState(false);
  const [newCommentText, setNewCommentText] = useState('');

  // Format Painter stored marks
  const [formatPainterMarks, setFormatPainterMarks] = useState<Record<string, unknown> | null>(null);

  const workspaceContainerRef = useRef<HTMLDivElement>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep docRef updated
  useEffect(() => {
    docRef.current = doc;
  }, [doc]);

  // Fit-to-width automatically on small mobile screens
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 640 && settings.zoom === 100) {
      const targetZoom = Math.max(45, Math.min(90, Math.floor(((window.innerWidth - 28) / 794) * 100)));
      onUpdateSettings({ zoom: targetZoom });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persistNow = useCallback(
    async (targetDoc: DocumentRecord) => {
      setSaveStatus('saving');
      setSaveErrorDetail(null);
      try {
        await saveDocument(targetDoc);
        onDocPersisted(targetDoc);
        setSaveStatus('saved');
      } catch (err) {
        setSaveStatus('error');
        setSaveErrorDetail(
          err instanceof Error
            ? err.message
            : 'خطا در ذخیره‌سازی محلی؛ احتمالاً فضای مرورگر پر است یا در حالت خصوصی قرار دارید.'
        );
      }
    },
    [onDocPersisted]
  );

  const scheduleAutoSave = useCallback(
    (updated: DocumentRecord) => {
      setSaveStatus('saving');
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        void persistNow(updated);
      }, 750);
    },
    [persistNow]
  );

  const updateDoc = useCallback(
    (patch: Partial<DocumentRecord>, immediate = false) => {
      setDoc((prev) => {
        const next: DocumentRecord = {
          ...prev,
          ...patch,
          updatedAtIso: new Date().toISOString(),
        };
        docRef.current = next;
        if (immediate) {
          void persistNow(next);
        } else {
          scheduleAutoSave(next);
        }
        return next;
      });
    },
    [persistNow, scheduleAutoSave]
  );

  // Flush unsaved changes on tab close / visibility change
  useEffect(() => {
    const flush = () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
        void saveDocument(docRef.current);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      flush();
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      TextStyle,
      FontFamily,
      FontSize,
      FontWeight,
      LetterSpacing,
      Color,
      Highlight.configure({ multicolor: true }),
      UnderlineExt,
      SubscriptExt,
      SuperscriptExt,
      TextAlign.configure({
        types: ['heading', 'paragraph'],
      }),
      LinkExt.configure({
        openOnClick: false,
        autolink: true,
      }),
      ResizableImage.configure({
        allowBase64: true,
      }),
      TableExt.configure({
        resizable: true,
      }),
      TableRowExt,
      EnhancedTableCell,
      EnhancedTableHeader,
      Placeholder.configure({
        placeholder: 'تایپ متن فارسی یا انگلیسی را اینجا شروع کنید...',
      }),
      CharacterCount,
      ParagraphFormatting,
      PageBreak,
      SectionBreak,
      DynamicField,
      FootnoteRef,
      BookmarkNode,
      TextBoxNode,
      ShapeNode,
      MathNode,
      TableOfContentsNode,
      CommentMark,
      SearchHighlight,
    ],
    content: initialDoc.content,
    editorProps: {
      attributes: {
        class: 'outline-none min-h-[600px]',
        spellcheck: 'true',
      },
      handlePaste: (_view, event) => {
        const items = event.clipboardData?.items;
        if (!items) return false;
        for (let i = 0; i < items.length; i += 1) {
          if (items[i].type.startsWith('image/')) {
            const file = items[i].getAsFile();
            if (file) {
              event.preventDefault();
              const reader = new FileReader();
              reader.onload = () => {
                if (typeof reader.result === 'string') {
                  editor?.chain().focus().setImage({ src: reader.result }).run();
                }
              };
              reader.readAsDataURL(file);
              return true;
            }
          }
        }
        return false;
      },
    },
    onUpdate: ({ editor: ed }) => {
      const json = ed.getJSON();
      const plainText = ed.getText({ blockSeparator: '\n' });
      const stats = computeTextStats(plainText);
      updateDoc({
        content: json,
        plainTextPreview: plainText.replace(/\s+/g, ' ').trim().slice(0, 180),
        wordCount: stats.words,
        charCount: stats.charsWithSpaces,
      });
    },
    onSelectionUpdate: ({ editor: ed }) => {
      if (formatPainterMarks) {
        const chain = ed.chain();
        if (formatPainterMarks.fontFamily) chain.setFontFamily(String(formatPainterMarks.fontFamily));
        if (formatPainterMarks.fontSize) chain.setFontSize(String(formatPainterMarks.fontSize));
        if (formatPainterMarks.color) chain.setColor(String(formatPainterMarks.color));
        if (formatPainterMarks.bold) chain.setBold();
        if (formatPainterMarks.italic) chain.setItalic();
        if (formatPainterMarks.underline) chain.setUnderline();
        chain.run();
        setFormatPainterMarks(null);
      }
    },
  });

  // Sync when switching to a different document ID
  useEffect(() => {
    setDoc(initialDoc);
    docRef.current = initialDoc;
    if (editor && initialDoc.content) {
      editor.commands.setContent(initialDoc.content, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialDoc.id]);

  // Global Word Keyboard Shortcuts (Cmd on macOS, Ctrl on Windows/Linux)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const key = e.key.toLowerCase();
      if (key === 's') {
        e.preventDefault();
        void persistNow(docRef.current);
      } else if (key === 'p') {
        e.preventDefault();
        window.print();
      } else if (key === 'f') {
        e.preventDefault();
        setSidePanel('find');
      } else if (key === 'h') {
        e.preventDefault();
        setSidePanel('find');
      } else if (key === 'k') {
        e.preventDefault();
        setHyperlinkOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [persistNow]);

  const handleInsertImageFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        editor?.chain().focus().setImage({ src: reader.result }).run();
      }
    };
    reader.readAsDataURL(file);
  };

  const handleApplyStyle = (st: CustomStyleDefinition) => {
    if (!editor) return;
    ensureFontLoaded(st.fontFamily);
    const chain = editor.chain().focus();
    if (st.baseTag === 'h1') chain.setHeading({ level: 1 });
    else if (st.baseTag === 'h2') chain.setHeading({ level: 2 });
    else if (st.baseTag === 'h3') chain.setHeading({ level: 3 });
    else if (st.baseTag === 'blockquote') chain.toggleBlockquote();
    else chain.setParagraph();

    chain
      .setFontFamily(st.fontFamily)
      .setFontSize(`${st.fontSize}pt`)
      .setFontWeight(String(st.fontWeight))
      .setColor(st.color)
      .setLineHeight(String(st.lineHeight));
    if (st.textAlign) chain.setTextAlign(st.textAlign);
    if (st.italic) chain.setItalic();
    chain.run();
  };

  const handleToggleFormatPainter = () => {
    if (!editor) return;
    if (formatPainterMarks) {
      setFormatPainterMarks(null);
      return;
    }
    const ts = editor.getAttributes('textStyle');
    setFormatPainterMarks({
      fontFamily: ts.fontFamily,
      fontSize: ts.fontSize,
      color: ts.color,
      bold: editor.isActive('bold'),
      italic: editor.isActive('italic'),
      underline: editor.isActive('underline'),
    });
  };

  const handleNormalizePersianDoc = () => {
    if (!editor) return;
    const json = editor.getJSON();
    const cleaned = transformJsonText(json, (s) => fixPersianHalfSpaces(normalizePersianCharacters(s)));
    editor.commands.setContent(cleaned, true);
  };

  const handleConvertDigits = (mode: DigitMode) => {
    updateDoc({ digitMode: mode });
    if (editor && mode !== 'auto') {
      const json = editor.getJSON();
      const converted = transformJsonText(json, (s) => applyDigitMode(s, mode));
      editor.commands.setContent(converted, true);
    }
  };

  const handleRefreshToc = () => {
    if (!editor) return;
    const headings: Array<{ level: number; text: string }> = [];
    editor.state.doc.descendants((n) => {
      if (n.type.name === 'heading' && n.textContent.trim()) {
        headings.push({ level: Number(n.attrs.level || 1), text: n.textContent.trim() });
      }
    });
    const json = editor.getJSON();
    let updatedAny = false;
    const updateTocNodes = (node: JSONContent): JSONContent => {
      if (node.type === 'tableOfContents') {
        updatedAny = true;
        return { ...node, attrs: { ...node.attrs, items: headings } };
      }
      if (Array.isArray(node.content)) {
        return { ...node, content: node.content.map(updateTocNodes) };
      }
      return node;
    };
    const nextJson = updateTocNodes(json);
    if (updatedAny) {
      editor.commands.setContent(nextJson, true);
    } else {
      editor.chain().focus().insertTableOfContents().run();
    }
  };

  const handleInsertFootnote = () => {
    if (!editor) return;
    const nextNum = doc.footnotes.length + 1;
    const id = generateId('fn');
    const text = window.prompt('متن پاورقی را وارد کنید:', 'توضیحات پاورقی...') ?? '';
    if (!text.trim()) return;
    editor.chain().focus().insertFootnoteRef(id, nextNum).run();
    updateDoc({
      footnotes: [...doc.footnotes, { id, number: nextNum, text: text.trim() }],
    });
  };

  const handleInsertBookmark = () => {
    if (!editor) return;
    const name = window.prompt('نام نشانک (Bookmark) را وارد کنید:', 'بخش-۱');
    if (!name?.trim()) return;
    editor.chain().focus().insertBookmark(name.trim()).run();
  };

  const handleInsertCaption = (kind: 'تصویر' | 'جدول') => {
    if (!editor) return;
    const label = window.prompt(`عنوان ${kind} را وارد کنید:`, `${kind} ۱: شرح`);
    if (!label?.trim()) return;
    editor
      .chain()
      .focus()
      .insertContent({
        type: 'paragraph',
        attrs: { dir: 'rtl', textAlign: 'center' },
        content: [
          {
            type: 'text',
            marks: [{ type: 'italic' }, { type: 'textStyle', attrs: { fontSize: '9.5pt', color: '#475569' } }],
            text: label.trim(),
          },
        ],
      })
      .run();
  };

  const handleAddCommentFromSelection = () => {
    if (!editor) return;
    const { from, to } = editor.state.selection;
    const quote = editor.state.doc.textBetween(from, to, ' ').trim();
    setSidePanel('comments');
    if (quote && newCommentText.trim()) {
      const id = generateId('cmt');
      editor.chain().focus().setComment(id).run();
      updateDoc({
        comments: [
          {
            id,
            quote: quote.slice(0, 120),
            text: newCommentText.trim(),
            author: 'کاربر محلی',
            createdAtIso: new Date().toISOString(),
            resolved: false,
          },
          ...doc.comments,
        ],
      });
      setNewCommentText('');
    }
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.();
    } else {
      void document.exitFullscreen?.();
    }
  };

  const searchState = editor ? searchPluginKey.getState(editor.state) : null;
  const plainDocText = editor?.getText({ blockSeparator: '\n' }) ?? '';
  const liveStats = useMemo(() => computeTextStats(plainDocText), [plainDocText]);
  const spellIssues = useMemo(
    () => (sidePanel === 'spell' ? analyzePersianTextIssues(plainDocText) : []),
    [plainDocText, sidePanel]
  );

  // "Tell me..." quick command palette items (matches Word screenshot!)
  const tellMeActions = useMemo(
    () => [
      { label: 'خروجی Word (DOCX)', run: () => setExportOpen(true) },
      { label: 'خروجی PDF برداری فارسی', run: () => setExportOpen(true) },
      { label: 'درج جدول جدید', run: () => { setActiveTab('insert'); editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(); } },
      { label: 'ویرایش سربرگ و پابرگ (Header & Footer)', run: () => setHfModal({ open: true, tab: 'header' }) },
      { label: 'درج تاریخ شمسی (jalaliDatePicker)', run: () => setDateModalOpen(true) },
      { label: 'تنظیمات صفحه و حاشیه (A4/Landscape)', run: () => setPageSetupOpen(true) },
      { label: 'جست‌وجو و جایگزینی (Ctrl+H)', run: () => setSidePanel('find') },
      { label: 'اصلاح خودکار ی/ک عربی و نیم‌فاصله فارسی', run: handleNormalizePersianDoc },
      { label: 'درج فهرست مطالب خودکار (TOC)', run: handleRefreshToc },
      { label: 'باز کردن فایل DOCX از سیستم', run: () => setImportOpen(true) },
      { label: 'تنظیمات و مرکز حریم خصوصی / پشتیبان‌گیری', run: () => onOpenSettings('privacy') },
      { label: 'چاپ سند (Print)', run: () => window.print() },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [editor]
  );

  const filteredTellMe = tellMeActions.filter(
    (a) => !tellMeQuery.trim() || a.label.toLowerCase().includes(tellMeQuery.trim().toLowerCase())
  );

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#E6E6E6] dark:bg-[#1E1E1E]" dir="rtl">
      {/* ==================== 1. WORD BLUE TITLE BAR (#2B579A) ==================== */}
      <header className="no-print z-40 bg-[#2B579A] text-white select-none">
        {/* Top Title & Quick Access Row */}
        <div className="flex items-center justify-between gap-2 px-2 sm:px-3 h-9 border-b border-white/10">
          {/* Right side (RTL start): Home + Quick Access Toolbar */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onBackHome}
              title="بازگشت به صفحه اصلی اسناد"
              className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-xs hover:bg-white/15 transition-colors"
            >
              <ArrowRight className="h-3.5 w-3.5 sm:hidden" />
              <Home className="h-3.5 w-3.5 hidden sm:block" />
              <span className="hidden md:inline font-bold">ورد آنلاین</span>
            </button>

            <span className="h-4 w-px bg-white/20 mx-0.5" />

            <button
              type="button"
              onClick={() => void persistNow(docRef.current)}
              title="ذخیره فوری در حافظه محلی (Ctrl/Cmd+S)"
              className="rounded p-1 hover:bg-white/15"
            >
              <Save className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => editor?.chain().focus().undo().run()}
              disabled={!editor?.can().undo()}
              title="واگرد (Undo - Ctrl/Cmd+Z)"
              className="rounded p-1 hover:bg-white/15 disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => editor?.chain().focus().redo().run()}
              disabled={!editor?.can().redo()}
              title="از نو (Redo - Ctrl/Cmd+Y)"
              className="rounded p-1 hover:bg-white/15 disabled:opacity-40"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              title="چاپ سند (Ctrl/Cmd+P)"
              className="hidden sm:inline-flex rounded p-1 hover:bg-white/15"
            >
              <Printer className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Center: Editable Document Title + Live Save Status */}
          <div className="flex items-center justify-center gap-2 min-w-0 flex-1 max-w-md">
            <input
              type="text"
              value={doc.title}
              onChange={(e) => updateDoc({ title: e.target.value })}
              aria-label="نام سند"
              className="w-full max-w-[220px] sm:max-w-[300px] truncate rounded bg-transparent px-2 py-0.5 text-center text-xs sm:text-[13px] font-medium text-white placeholder-blue-200 hover:bg-white/10 focus:bg-white focus:text-slate-900 focus:outline-none"
            />
            <span
              className="hidden sm:inline-flex shrink-0 items-center gap-1 rounded bg-white/15 px-2 py-0.5 text-[10.5px]"
              title={saveErrorDetail || 'ذخیره‌سازی خودکار محلی در مرورگر'}
            >
              {saveStatus === 'saving' && (
                <>
                  <Loader2 className="h-3 w-3 animate-spin" />
                  در حال ذخیره...
                </>
              )}
              {saveStatus === 'saved' && (
                <>
                  <Check className="h-3 w-3 text-emerald-300" />
                  ذخیره شد (محلی)
                </>
              )}
              {saveStatus === 'error' && (
                <>
                  <AlertCircle className="h-3 w-3 text-red-300" />
                  خطا در ذخیره
                </>
              )}
            </span>
          </div>

          {/* Left side (RTL end): Export + Theme + Settings */}
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setExportOpen(true)}
              className="inline-flex items-center gap-1 rounded bg-[#1E3F72] hover:bg-[#17325C] border border-white/20 px-2.5 py-1 text-[11px] font-semibold transition-colors"
              title="دریافت خروجی DOCX، PDF، تصویر و..."
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">خروجی فایل</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
              }
              title="تغییر تم روشن / تاریک"
              className="rounded p-1 hover:bg-white/15"
            >
              {settings.theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => onOpenSettings('general')}
              title="تنظیمات و حریم خصوصی"
              className="rounded p-1 hover:bg-white/15"
            >
              <Settings className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* ==================== 2. RIBBON TAB BAR (Exact Word Seamless Style) ==================== */}
        <div className="flex items-end justify-between gap-2 px-1 sm:px-2 pt-0.5 text-xs overflow-x-auto">
          <div className="flex items-end gap-0.5 shrink-0" role="tablist" aria-label="تب‌های نوار ابزار">
            {/* File Backstage Tab */}
            <div className="relative">
              <button
                ref={fileBtnRef}
                type="button"
                aria-haspopup="menu"
                aria-expanded={fileMenuOpen}
                onClick={() => setFileMenuOpen((v) => !v)}
                className="rounded-t-xs bg-[#1E3F72] hover:bg-[#17325C] px-3.5 py-1.5 font-semibold text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
              >
                فایل
              </button>

              <FloatingPopover
                open={fileMenuOpen}
                anchorRef={fileBtnRef}
                onClose={() => setFileMenuOpen(false)}
                align="right"
                minWidth={240}
                maxWidth={270}
                role="menu"
                ariaLabel="منوی فایل"
                className="py-1.5 text-xs"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { setFileMenuOpen(false); onCreateNewDoc(); }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 hover:bg-blue-50 dark:hover:bg-slate-800"
                >
                  <FilePlus className="h-4 w-4 text-[#2B579A]" />
                  سند جدید (New)
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { setFileMenuOpen(false); setImportOpen(true); }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 hover:bg-blue-50 dark:hover:bg-slate-800"
                >
                  <FileUp className="h-4 w-4 text-emerald-700" />
                  باز کردن فایل (DOCX / TXT / RTF...)
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { setFileMenuOpen(false); void persistNow(docRef.current); }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 hover:bg-blue-50 dark:hover:bg-slate-800"
                >
                  <Save className="h-4 w-4 text-[#2B579A]" />
                  ذخیره محلی در برنامه
                </button>
                <div className="my-1 border-t border-slate-200 dark:border-slate-700" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { setFileMenuOpen(false); setExportOpen(true); }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 font-semibold text-[#2B579A] hover:bg-blue-50 dark:hover:bg-slate-800"
                >
                  <Download className="h-4 w-4" />
                  خروجی گرفتن (DOCX / PDF / تصویر...)
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { setFileMenuOpen(false); window.print(); }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 hover:bg-blue-50 dark:hover:bg-slate-800"
                >
                  <Printer className="h-4 w-4 text-slate-600" />
                  چاپ (Print)
                </button>
                <div className="my-1 border-t border-slate-200 dark:border-slate-700" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { setFileMenuOpen(false); onOpenSettings('privacy'); }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 hover:bg-blue-50 dark:hover:bg-slate-800"
                >
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  حریم خصوصی و پشتیبان‌گیری
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { setFileMenuOpen(false); onBackHome(); }}
                  className="flex w-full items-center gap-2.5 px-3.5 py-2 hover:bg-blue-50 dark:hover:bg-slate-800"
                >
                  <Home className="h-4 w-4 text-slate-500" />
                  بازگشت به صفحه اصلی
                </button>
              </FloatingPopover>
            </div>

            {RIBBON_TABS.map((t) => {
              const isActive = activeTab === t.id && !settings.ribbonCollapsed;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setActiveTab(t.id);
                    if (settings.ribbonCollapsed) onUpdateSettings({ ribbonCollapsed: false });
                    if (typeof window !== 'undefined' && window.innerWidth < 768) {
                      setMobileRibbonOpen(true);
                    }
                  }}
                  className={`rounded-t-xs px-3 py-1.5 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${
                    isActive
                      ? 'bg-[#F3F3F3] dark:bg-[#252526] text-[#2B579A] dark:text-blue-300 font-semibold'
                      : 'text-white/95 hover:bg-white/15'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Word "Tell me..." Quick Tool Search (Desktop, matching screenshot!) */}
          <div className="relative hidden lg:flex items-center pb-1">
            <div className="relative">
              <Lightbulb className="pointer-events-none absolute right-2 top-1.5 h-3.5 w-3.5 text-amber-200" />
              <input
                ref={tellMeInputRef}
                type="text"
                role="combobox"
                aria-expanded={tellMeOpen}
                aria-label="جست‌وجوی سریع ابزارها"
                value={tellMeQuery}
                onFocus={() => setTellMeOpen(true)}
                onChange={(e) => {
                  setTellMeQuery(e.target.value);
                  setTellMeOpen(true);
                }}
                placeholder="چه کاری می‌خواهید انجام دهید؟..."
                className="w-56 rounded bg-white/15 py-1 pr-7 pl-2 text-[11px] text-white placeholder-blue-100/80 focus:bg-white focus:text-slate-900 focus:placeholder-slate-400 focus:outline-none transition-colors"
              />
              <FloatingPopover
                open={tellMeOpen}
                anchorRef={tellMeInputRef}
                onClose={() => setTellMeOpen(false)}
                align="left"
                minWidth={260}
                maxWidth={300}
                role="listbox"
                ariaLabel="نتایج جست‌وجوی ابزار"
                className="py-1 text-xs max-h-64 overflow-y-auto"
              >
                {filteredTellMe.length === 0 ? (
                  <div className="px-3 py-2 text-slate-400 text-center">ابزاری یافت نشد</div>
                ) : (
                  filteredTellMe.map((a, idx) => (
                    <button
                      key={idx}
                      type="button"
                      role="option"
                      aria-selected={false}
                      onClick={() => {
                        a.run();
                        setTellMeQuery('');
                        setTellMeOpen(false);
                      }}
                      className="block w-full px-3 py-2 text-right hover:bg-blue-50 dark:hover:bg-slate-800"
                    >
                      {a.label}
                    </button>
                  ))
                )}
              </FloatingPopover>
            </div>
          </div>
        </div>
      </header>

      {/* Storage Error Alert Banner (Never pretends save succeeded!) */}
      {saveStatus === 'error' && saveErrorDetail && (
        <div className="no-print flex items-center justify-between bg-red-600 px-4 py-1.5 text-xs text-white">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>هشدار ذخیره‌سازی محلی: {saveErrorDetail}</span>
          </div>
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="rounded bg-white/20 px-2.5 py-0.5 font-semibold hover:bg-white/30"
          >
            خروجی فوری فایل
          </button>
        </div>
      )}

      {/* ==================== 3. DESKTOP RIBBON TOOLBAR ==================== */}
      <div className="no-print hidden md:block">
        <RibbonToolbar
          editor={editor}
          doc={doc}
          activeTab={activeTab}
          collapsed={settings.ribbonCollapsed}
          customFonts={customFonts}
          viewMode={settings.viewMode}
          pageDisplayMode={settings.pageDisplayMode}
          showRuler={settings.showRuler}
          showFormattingMarks={settings.showFormattingMarks}
          zoom={settings.zoom}
          formatPainterActive={Boolean(formatPainterMarks)}
          onToggleCollapse={() =>
            onUpdateSettings({ ribbonCollapsed: !settings.ribbonCollapsed })
          }
          onCustomFontAdded={onCustomFontAdded}
          onUpdateDoc={(patch) => updateDoc(patch)}
          onApplyStyle={handleApplyStyle}
          onToggleFormatPainter={handleToggleFormatPainter}
          onNormalizePersianDoc={handleNormalizePersianDoc}
          onConvertDigits={handleConvertDigits}
          onInsertImageFile={handleInsertImageFile}
          onOpenDateModal={() => setDateModalOpen(true)}
          onOpenHeaderFooter={(tab) => setHfModal({ open: true, tab })}
          onOpenPageSetup={() => setPageSetupOpen(true)}
          onOpenHyperlink={() => setHyperlinkOpen(true)}
          onOpenSpecialChars={() => setSpecialCharsOpen(true)}
          onOpenMath={() => setMathOpen(true)}
          onOpenStyleEditor={() => setStyleEditorOpen(true)}
          onOpenFindReplace={() => setSidePanel('find')}
          onOpenCommentsPanel={() => setSidePanel('comments')}
          onOpenSpellPanel={() => setSidePanel('spell')}
          onAddCommentFromSelection={handleAddCommentFromSelection}
          onInsertFootnote={handleInsertFootnote}
          onInsertBookmark={handleInsertBookmark}
          onInsertCaption={handleInsertCaption}
          onRefreshToc={handleRefreshToc}
          onChangeViewMode={(m: ViewMode) => onUpdateSettings({ viewMode: m })}
          onChangePageDisplayMode={(m: PageDisplayMode) => onUpdateSettings({ pageDisplayMode: m })}
          onToggleRuler={() => onUpdateSettings({ showRuler: !settings.showRuler })}
          onToggleFormattingMarks={() =>
            onUpdateSettings({ showFormattingMarks: !settings.showFormattingMarks })
          }
          onChangeZoom={(z) => onUpdateSettings({ zoom: z })}
          onToggleFullscreen={handleToggleFullscreen}
          onOpenExport={() => setExportOpen(true)}
          onOpenImport={() => setImportOpen(true)}
          onPrint={() => window.print()}
        />
      </div>

      {/* ==================== 3b. MOBILE COMPACT TOUCH BAR + EXPANDABLE DRAWER ==================== */}
      <div className="no-print md:hidden border-b border-[#D2D2D2] dark:border-slate-700 bg-[#F3F3F3] dark:bg-[#252526]">
        <div className="flex items-center justify-between gap-1 overflow-x-auto px-2 py-1.5">
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => editor?.chain().focus().toggleBold().run()}
              className={`rounded p-2 ${editor?.isActive('bold') ? 'bg-[#CDE1F7] text-[#1E3F72]' : ''}`}
              aria-label="ضخیم"
            >
              <Bold className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => editor?.chain().focus().toggleItalic().run()}
              className={`rounded p-2 ${editor?.isActive('italic') ? 'bg-[#CDE1F7] text-[#1E3F72]' : ''}`}
              aria-label="مورب"
            >
              <Italic className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => editor?.chain().focus().toggleUnderline().run()}
              className={`rounded p-2 ${editor?.isActive('underline') ? 'bg-[#CDE1F7] text-[#1E3F72]' : ''}`}
              aria-label="زیرخط"
            >
              <Underline className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => editor?.chain().focus().setTextAlign('right').run()}
              className="rounded p-2"
              aria-label="راست‌چین"
            >
              <AlignRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => editor?.chain().focus().setTextAlign('center').run()}
              className="rounded p-2"
              aria-label="وسط‌چین"
            >
              <AlignCenter className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => editor?.chain().focus().setTextAlign('left').run()}
              className="rounded p-2"
              aria-label="چپ‌چین"
            >
              <AlignLeft className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileRibbonOpen((v) => !v)}
            className="inline-flex shrink-0 items-center gap-1 rounded bg-[#2B579A] px-2.5 py-1.5 text-[11px] font-semibold text-white"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{mobileRibbonOpen ? 'بستن ابزارها' : 'همه ابزارها'}</span>
            <ChevronDown className={`h-3 w-3 transition-transform ${mobileRibbonOpen ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {mobileRibbonOpen && (
          <div className="max-h-56 overflow-y-auto border-t border-slate-300 dark:border-slate-700">
            <RibbonToolbar
              editor={editor}
              doc={doc}
              activeTab={activeTab}
              collapsed={false}
              customFonts={customFonts}
              viewMode={settings.viewMode}
              pageDisplayMode={settings.pageDisplayMode}
              showRuler={false}
              showFormattingMarks={settings.showFormattingMarks}
              zoom={settings.zoom}
              formatPainterActive={Boolean(formatPainterMarks)}
              onToggleCollapse={() => setMobileRibbonOpen(false)}
              onCustomFontAdded={onCustomFontAdded}
              onUpdateDoc={(patch) => updateDoc(patch)}
              onApplyStyle={handleApplyStyle}
              onToggleFormatPainter={handleToggleFormatPainter}
              onNormalizePersianDoc={handleNormalizePersianDoc}
              onConvertDigits={handleConvertDigits}
              onInsertImageFile={handleInsertImageFile}
              onOpenDateModal={() => setDateModalOpen(true)}
              onOpenHeaderFooter={(tab) => setHfModal({ open: true, tab })}
              onOpenPageSetup={() => setPageSetupOpen(true)}
              onOpenHyperlink={() => setHyperlinkOpen(true)}
              onOpenSpecialChars={() => setSpecialCharsOpen(true)}
              onOpenMath={() => setMathOpen(true)}
              onOpenStyleEditor={() => setStyleEditorOpen(true)}
              onOpenFindReplace={() => { setMobileRibbonOpen(false); setSidePanel('find'); }}
              onOpenCommentsPanel={() => { setMobileRibbonOpen(false); setSidePanel('comments'); }}
              onOpenSpellPanel={() => { setMobileRibbonOpen(false); setSidePanel('spell'); }}
              onAddCommentFromSelection={handleAddCommentFromSelection}
              onInsertFootnote={handleInsertFootnote}
              onInsertBookmark={handleInsertBookmark}
              onInsertCaption={handleInsertCaption}
              onRefreshToc={handleRefreshToc}
              onChangeViewMode={(m) => onUpdateSettings({ viewMode: m })}
              onChangePageDisplayMode={(m) => onUpdateSettings({ pageDisplayMode: m })}
              onToggleRuler={() => onUpdateSettings({ showRuler: !settings.showRuler })}
              onToggleFormattingMarks={() =>
                onUpdateSettings({ showFormattingMarks: !settings.showFormattingMarks })
              }
              onChangeZoom={(z) => onUpdateSettings({ zoom: z })}
              onToggleFullscreen={handleToggleFullscreen}
              onOpenExport={() => setExportOpen(true)}
              onOpenImport={() => setImportOpen(true)}
              onPrint={() => window.print()}
            />
          </div>
        )}
      </div>

      {/* ==================== 4. MAIN WORKSPACE + OPTIONAL SIDE PANEL ==================== */}
      <div className="flex flex-1 min-h-0 overflow-hidden relative">
        {/* Side Panel (Find & Replace / Comments / Persian Check) */}
        {sidePanel !== 'none' && (
          <aside className="no-print z-30 w-72 sm:w-80 shrink-0 border-l border-[#D2D2D2] dark:border-slate-700 bg-white dark:bg-slate-900 flex flex-col overflow-hidden shadow-md">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 px-3 py-2.5 bg-slate-50 dark:bg-slate-800/80">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#2B579A] dark:text-blue-300">
                {sidePanel === 'find' && <Search className="h-4 w-4" />}
                {sidePanel === 'comments' && <MessageSquare className="h-4 w-4" />}
                {sidePanel === 'spell' && <SpellCheck className="h-4 w-4" />}
                <span>
                  {sidePanel === 'find'
                    ? 'جست‌وجو و جایگزینی'
                    : sidePanel === 'comments'
                      ? 'دیدگاه‌های سند'
                      : 'بازبینی نگارش فارسی'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSidePanel('none');
                  editor?.commands.clearSearch();
                }}
                className="rounded p-1 hover:bg-slate-200 dark:hover:bg-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
              {sidePanel === 'find' && (
                <>
                  <div className="space-y-1.5">
                    <label className="block font-semibold">عبارت جست‌وجو:</label>
                    <input
                      type="text"
                      value={findTerm}
                      onChange={(e) => {
                        setFindTerm(e.target.value);
                        editor?.commands.setSearchTerm(e.target.value, matchCase);
                      }}
                      placeholder="کلمه یا عبارت..."
                      className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-1.5"
                      autoFocus
                    />
                    <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={matchCase}
                        onChange={(e) => {
                          setMatchCase(e.target.checked);
                          editor?.commands.setSearchTerm(findTerm, e.target.checked);
                        }}
                        className="accent-[#2B579A]"
                      />
                      حساس به حروف بزرگ و کوچک انگلیسی
                    </label>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>
                        نتایج یافت‌شده:{' '}
                        <strong>
                          {toPersianDigits(String(searchState?.matches.length ?? 0))}
                        </strong>
                      </span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => editor?.commands.prevSearchMatch()}
                          className="rounded border border-slate-300 px-2 py-0.5 hover:bg-slate-100"
                        >
                          قبلی
                        </button>
                        <button
                          type="button"
                          onClick={() => editor?.commands.nextSearchMatch()}
                          className="rounded border border-slate-300 px-2 py-0.5 hover:bg-slate-100"
                        >
                          بعدی
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-slate-200 dark:border-slate-700 pt-3 space-y-1.5">
                    <label className="block font-semibold">جایگزینی با:</label>
                    <input
                      type="text"
                      value={replaceTerm}
                      onChange={(e) => setReplaceTerm(e.target.value)}
                      placeholder="عبارت جایگزین..."
                      className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-1.5"
                    />
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => editor?.commands.replaceCurrentMatch(replaceTerm)}
                        className="flex-1 rounded bg-[#2B579A] py-1.5 text-white font-semibold hover:bg-[#1E3F72]"
                      >
                        جایگزینی مورد فعلی
                      </button>
                      <button
                        type="button"
                        onClick={() => editor?.commands.replaceAllMatches(replaceTerm)}
                        className="flex-1 rounded border border-[#2B579A] py-1.5 text-[#2B579A] font-semibold hover:bg-blue-50"
                      >
                        جایگزینی همه
                      </button>
                    </div>
                  </div>
                </>
              )}

              {sidePanel === 'comments' && (
                <>
                  <div className="space-y-2 rounded border border-slate-200 dark:border-slate-700 p-2.5 bg-slate-50 dark:bg-slate-800/50">
                    <textarea
                      rows={2}
                      value={newCommentText}
                      onChange={(e) => setNewCommentText(e.target.value)}
                      placeholder="متن دیدگاه جدید را بنویسید (برای اتصال به متن، ابتدا بخشی از متن را انتخاب کنید)..."
                      className="w-full rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 p-2 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newCommentText.trim()) return;
                        const { from, to } = editor?.state.selection ?? { from: 0, to: 0 };
                        const quote = editor?.state.doc.textBetween(from, to, ' ').trim() || '';
                        const id = generateId('cmt');
                        if (quote) editor?.chain().focus().setComment(id).run();
                        updateDoc({
                          comments: [
                            {
                              id,
                              quote: quote.slice(0, 100),
                              text: newCommentText.trim(),
                              author: 'کاربر محلی',
                              createdAtIso: new Date().toISOString(),
                              resolved: false,
                            },
                            ...doc.comments,
                          ],
                        });
                        setNewCommentText('');
                      }}
                      className="w-full rounded bg-[#2B579A] py-1.5 font-semibold text-white hover:bg-[#1E3F72]"
                    >
                      ثبت دیدگاه محلی
                    </button>
                  </div>

                  {doc.comments.length === 0 ? (
                    <p className="text-center text-slate-500 py-6">هنوز دیدگاهی ثبت نشده است.</p>
                  ) : (
                    <div className="space-y-2">
                      {doc.comments.map((c) => (
                        <div
                          key={c.id}
                          className={`rounded border p-2.5 space-y-1.5 ${
                            c.resolved
                              ? 'border-emerald-200 bg-emerald-50/40 dark:bg-emerald-950/20 opacity-75'
                              : 'border-amber-200 bg-amber-50/50 dark:bg-amber-950/20'
                          }`}
                        >
                          {c.quote && (
                            <div className="truncate rounded bg-white/80 dark:bg-slate-800 px-2 py-0.5 text-[10.5px] italic text-slate-500">
                              «{c.quote}»
                            </div>
                          )}
                          <p className="text-slate-800 dark:text-slate-100 leading-relaxed">{c.text}</p>
                          <div className="flex items-center justify-between text-[10px] text-slate-500">
                            <span>
                              {formatIsoToJalali(c.createdAtIso, {
                                timeZone: settings.timezone,
                                includeTime: true,
                              })}
                            </span>
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  updateDoc({
                                    comments: doc.comments.map((item) =>
                                      item.id === c.id
                                        ? { ...item, resolved: !item.resolved }
                                        : item
                                    ),
                                  })
                                }
                                className="text-[#2B579A] hover:underline"
                              >
                                {c.resolved ? 'بازگشایی' : 'حل شد'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateDoc({
                                    comments: doc.comments.filter((item) => item.id !== c.id),
                                  })
                                }
                                className="text-red-600"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {sidePanel === 'spell' && (
                <>
                  <div className="rounded bg-slate-50 dark:bg-slate-800 p-2.5 space-y-1">
                    <div className="font-semibold">آمار دقیق متن:</div>
                    <div>کلمات: {toPersianDigits(String(liveStats.words))}</div>
                    <div>کاراکترها (با فاصله): {toPersianDigits(String(liveStats.charsWithSpaces))}</div>
                    <div>کاراکترها (بدون فاصله): {toPersianDigits(String(liveStats.charsWithoutSpaces))}</div>
                    <div>پاراگراف‌ها: {toPersianDigits(String(liveStats.paragraphs))}</div>
                  </div>

                  {spellIssues.length === 0 ? (
                    <div className="rounded border border-emerald-200 bg-emerald-50 dark:bg-emerald-950/30 p-3 text-emerald-800 dark:text-emerald-200">
                      مورد نگارشی استانداردسازی (ی/ک عربی یا نیم‌فاصله) یافت نشد ✓
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {spellIssues.map((issue, i) => (
                        <div
                          key={i}
                          className="rounded border border-amber-200 bg-amber-50/70 dark:bg-amber-950/20 p-2.5 space-y-1"
                        >
                          <p className="text-slate-800 dark:text-slate-200">{issue.message}</p>
                          <div className="text-[10.5px] text-slate-500">
                            پیشنهاد: <strong className="text-emerald-700">{issue.suggestion}</strong>
                          </div>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={handleNormalizePersianDoc}
                        className="w-full rounded bg-[#2B579A] py-2 font-semibold text-white hover:bg-[#1E3F72]"
                      >
                        اصلاح خودکار همه موارد نگارشی فارسی
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </aside>
        )}

        {/* Paginated Print Layout Workspace */}
        <PaginatedWorkspace
          editor={editor}
          doc={doc}
          zoom={settings.zoom}
          viewMode={settings.viewMode}
          pageDisplayMode={settings.pageDisplayMode}
          showRuler={settings.showRuler}
          showFormattingMarks={settings.showFormattingMarks}
          timeZone={settings.timezone}
          containerRef={workspaceContainerRef}
          onPageCountChange={(cnt) => {
            if (cnt !== docRef.current.pageCount) {
              updateDoc({ pageCount: cnt });
            }
          }}
          onOpenHeaderFooterModal={(tab) => setHfModal({ open: true, tab })}
          onEditFootnote={(id, text) =>
            updateDoc({
              footnotes: doc.footnotes.map((f) => (f.id === id ? { ...f, text } : f)),
            })
          }
          onDeleteFootnote={(id) =>
            updateDoc({
              footnotes: doc.footnotes.filter((f) => f.id !== id),
            })
          }
        />
      </div>

      {/* ==================== 5. WORD CLASSIC BOTTOM STATUS BAR ==================== */}
      <footer className="no-print z-30 flex items-center justify-between gap-2 border-t border-[#D2D2D2] dark:border-slate-700 bg-[#F3F3F3] dark:bg-[#252526] px-3 h-7 text-[11px] text-[#444444] dark:text-slate-300 select-none">
        {/* Right side: Page count, Word count, Char count, Direction */}
        <div className="flex items-center gap-3 overflow-x-auto whitespace-nowrap">
          <span>
            صفحه {toPersianDigits('1')} از {toPersianDigits(String(doc.pageCount || 1))}
          </span>
          <button
            type="button"
            onClick={() => setSidePanel(sidePanel === 'spell' ? 'none' : 'spell')}
            className="hover:underline"
            title="آمار دقیق کلمات و بازبینی نگارش"
          >
            {toPersianDigits(String(liveStats.words))} کلمه
          </button>
          <span className="hidden sm:inline text-slate-500">
            {toPersianDigits(String(liveStats.charsWithSpaces))} کاراکتر
          </span>
          <span className="hidden md:inline text-slate-500">
            {doc.defaultDirection === 'rtl' ? 'فارسی (RTL)' : 'English (LTR)'}
          </span>
          <span className="hidden lg:inline text-emerald-700 dark:text-emerald-400">
            ذخیره‌سازی محلی فعال
          </span>
        </div>

        {/* Left side: View Mode Buttons + Zoom Slider (Exact screenshot match!) */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:flex items-center gap-0.5 border-l border-slate-300 dark:border-slate-600 pl-2">
            <button
              type="button"
              onClick={() => onUpdateSettings({ viewMode: 'print' })}
              title="نمای چاپ (Print Layout)"
              className={`rounded-xs p-1 ${
                settings.viewMode === 'print'
                  ? 'bg-[#D6D6D6] dark:bg-slate-700 text-slate-900 dark:text-white'
                  : 'hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ viewMode: 'web' })}
              title="نمای وب (Web Layout)"
              className={`rounded-xs p-1 ${
                settings.viewMode === 'web'
                  ? 'bg-[#D6D6D6] dark:bg-slate-700 text-slate-900 dark:text-white'
                  : 'hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5" dir="ltr">
            <button
              type="button"
              onClick={() => onUpdateSettings({ zoom: Math.max(45, settings.zoom - 10) })}
              className="rounded p-0.5 hover:bg-slate-200 dark:hover:bg-slate-700"
              title="کوچک‌نمایی"
            >
              <Minus className="h-3 w-3" />
            </button>
            <input
              type="range"
              min={45}
              max={200}
              step={5}
              value={settings.zoom}
              onChange={(e) => onUpdateSettings({ zoom: Number(e.target.value) })}
              className="w-16 sm:w-24 h-1 accent-[#2B579A] cursor-pointer"
              aria-label="بزرگ‌نمایی"
            />
            <button
              type="button"
              onClick={() => onUpdateSettings({ zoom: Math.min(200, settings.zoom + 10) })}
              className="rounded p-0.5 hover:bg-slate-200 dark:hover:bg-slate-700"
              title="بزرگ‌نمایی"
            >
              <Plus className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined' && window.innerWidth < 768) {
                  const fit = Math.max(45, Math.min(100, Math.floor(((window.innerWidth - 28) / 794) * 100)));
                  onUpdateSettings({ zoom: settings.zoom === 100 ? fit : 100 });
                } else {
                  onUpdateSettings({ zoom: 100 });
                }
              }}
              className="min-w-[36px] text-center font-mono text-[10.5px] hover:underline"
              title="بازنشانی بزرگ‌نمایی به ۱۰۰٪ یا عرض صفحه"
            >
              {settings.zoom}%
            </button>
          </div>
        </div>
      </footer>

      {/* ==================== 6. MODALS ==================== */}
      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        doc={doc}
        customFonts={customFonts}
        defaultFormat={settings.lastExportFormat}
        timeZone={settings.timezone}
        getEditorHtml={() => editor?.getHTML() ?? ''}
        getPagesRootElement={() =>
          workspaceContainerRef.current?.querySelector('[data-word-pages-root="true"]') ?? null
        }
        onFormatUsed={(fmt: ExportFormat) => onUpdateSettings({ lastExportFormat: fmt })}
        onPrintFallback={() => window.print()}
      />

      <ImportDocumentModal
        open={importOpen}
        settings={settings}
        onImported={(imported, report) => onImportedDoc(imported, report)}
        onClose={() => setImportOpen(false)}
      />

      <HeaderFooterModal
        open={hfModal.open}
        initialTab={hfModal.tab}
        config={doc.headerFooter}
        headerDistance={doc.pageSetup.headerDistance}
        footerDistance={doc.pageSetup.footerDistance}
        timeZone={settings.timezone}
        onSave={(nextConfig, nextDist) =>
          updateDoc(
            {
              headerFooter: nextConfig,
              pageSetup: {
                ...doc.pageSetup,
                headerDistance: nextDist.headerDistance,
                footerDistance: nextDist.footerDistance,
              },
            },
            true
          )
        }
        onClose={() => setHfModal({ ...hfModal, open: false })}
      />

      <DateInsertModal
        open={dateModalOpen}
        timeZone={settings.timezone}
        onInsert={(formatted) => {
          editor?.chain().focus().insertDynamicField('jalaliDate', formatted).run();
        }}
        onClose={() => setDateModalOpen(false)}
      />

      <PageSetupModal
        open={pageSetupOpen}
        pageSetup={doc.pageSetup}
        documentDateJalali={doc.documentDateJalali}
        timeZone={settings.timezone}
        onSave={(setup, docDateJalali, docDateIso) =>
          updateDoc(
            {
              pageSetup: setup,
              documentDateJalali: docDateJalali,
              ...(docDateIso ? { documentDateIso: docDateIso } : {}),
            },
            true
          )
        }
        onClose={() => setPageSetupOpen(false)}
      />

      <HyperlinkModal
        open={hyperlinkOpen}
        initialUrl={editor?.getAttributes('link').href || ''}
        onConfirm={(url, label) => {
          if (!editor) return;
          if (label && editor.state.selection.empty) {
            editor
              .chain()
              .focus()
              .insertContent({
                type: 'text',
                text: label,
                marks: [{ type: 'link', attrs: { href: url } }],
              })
              .run();
          } else {
            editor.chain().focus().setLink({ href: url }).run();
          }
        }}
        onClose={() => setHyperlinkOpen(false)}
      />

      <SpecialCharsModal
        open={specialCharsOpen}
        onInsert={(ch) => editor?.chain().focus().insertContent(ch).run()}
        onClose={() => setSpecialCharsOpen(false)}
      />

      <MathFormulaModal
        open={mathOpen}
        onInsert={(formula) => editor?.chain().focus().insertMathFormula(formula).run()}
        onClose={() => setMathOpen(false)}
      />

      <StyleEditorModal
        open={styleEditorOpen}
        onSaveStyle={(newStyle) => {
          updateDoc({ customStyles: [...doc.customStyles, newStyle] }, true);
          handleApplyStyle(newStyle);
        }}
        onClose={() => setStyleEditorOpen(false)}
      />
    </div>
  );
}
