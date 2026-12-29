'use client';

import React, { useRef, useState } from 'react';
import type { Editor } from '@tiptap/react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  BookOpen,
  Bookmark,
  Calendar,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Clipboard,
  Columns,
  Copy,
  Download,
  Eraser,
  FileImage,
  FilePlus,
  FileText,
  FileUp,
  Hash,
  Heading,
  Highlighter,
  Image as ImageIcon,
  IndentDecrease,
  IndentIncrease,
  Italic,
  LayoutGrid,
  Link as LinkIcon,
  List,
  ListOrdered,
  ListTree,
  Maximize2,
  MessageSquarePlus,
  Minus,
  PaintBucket,
  Paintbrush,
  Pilcrow,
  Plus,
  Printer,
  Replace,
  Ruler,
  Scissors,
  Search,
  SeparatorHorizontal,
  Shapes,
  Sigma,
  Sparkles,
  SpellCheck,
  Square,
  Strikethrough,
  Subscript,
  Superscript,
  Table as TableIcon,
  Type,
  Underline,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  MARGIN_PRESETS,
  PAPER_DIMENSIONS_MM,
  type CustomFontRecord,
  type CustomStyleDefinition,
  type DigitMode,
  type DocumentRecord,
  type PageDisplayMode,
  type PaperSize,
  type ViewMode,
} from '@/types/document';
import FontPicker from '@/components/FontPicker';
import FloatingPopover from '@/components/ui/FloatingPopover';
import { buildCssFontStack, ensureFontLoaded } from '@/lib/fonts';
import { ZWNJ } from '@/lib/persian';

export type RibbonTabKey = 'home' | 'insert' | 'layout' | 'references' | 'review' | 'view';

export interface RibbonToolbarProps {
  editor: Editor | null;
  doc: DocumentRecord;
  activeTab: RibbonTabKey;
  collapsed: boolean;
  customFonts: CustomFontRecord[];
  viewMode: ViewMode;
  pageDisplayMode: PageDisplayMode;
  showRuler: boolean;
  showFormattingMarks: boolean;
  zoom: number;
  formatPainterActive: boolean;
  onToggleCollapse: () => void;
  onCustomFontAdded: (font: CustomFontRecord) => void;
  onUpdateDoc: (patch: Partial<DocumentRecord>) => void;
  onApplyStyle: (style: CustomStyleDefinition) => void;
  onToggleFormatPainter: () => void;
  onNormalizePersianDoc: () => void;
  onConvertDigits: (mode: DigitMode) => void;
  onInsertImageFile: (file: File) => void;
  onOpenDateModal: () => void;
  onOpenHeaderFooter: (tab: 'header' | 'footer') => void;
  onOpenPageSetup: () => void;
  onOpenHyperlink: () => void;
  onOpenSpecialChars: () => void;
  onOpenMath: () => void;
  onOpenStyleEditor: () => void;
  onOpenFindReplace: (withReplace: boolean) => void;
  onOpenCommentsPanel: () => void;
  onOpenSpellPanel: () => void;
  onAddCommentFromSelection: () => void;
  onInsertFootnote: () => void;
  onInsertBookmark: () => void;
  onInsertCaption: (kind: 'تصویر' | 'جدول') => void;
  onRefreshToc: () => void;
  onChangeViewMode: (mode: ViewMode) => void;
  onChangePageDisplayMode: (mode: PageDisplayMode) => void;
  onToggleRuler: () => void;
  onToggleFormattingMarks: () => void;
  onChangeZoom: (z: number) => void;
  onToggleFullscreen: () => void;
  onOpenExport: () => void;
  onOpenImport: () => void;
  onPrint: () => void;
}

const FONT_SIZES = [8, 9, 10, 10.5, 11, 12, 13, 14, 16, 18, 20, 22, 24, 28, 32, 36, 48, 72];
const TEXT_COLORS = [
  '#111827', '#2B579A', '#1E3A8A', '#DC2626', '#B91C1C', '#047857',
  '#D97706', '#7C3AED', '#475569', '#0F766E', '#BE185D', '#FFFFFF',
];
const HIGHLIGHT_COLORS = [
  '#FEF08A', '#BBF7D0', '#BFDBFE', '#FBCFE8', '#FED7AA', '#E9D5FF', '#E2E8F0', 'transparent',
];

function RibbonGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col justify-between border-l border-[#D4D4D4] dark:border-slate-700 px-2.5 first:pr-2 last:border-l-0 shrink-0 min-h-[78px]">
      <div className="flex items-center gap-1.5 flex-1">{children}</div>
      <div className="mt-0.5 text-center text-[10px] text-[#666666] dark:text-slate-400 select-none leading-tight">
        {title}
      </div>
    </div>
  );
}

function IconBtn({
  active = false,
  disabled = false,
  title,
  onClick,
  children,
  className = '',
}: {
  active?: boolean;
  disabled?: boolean;
  title: string;
  onClick: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      title={title}
      aria-label={title}
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex items-center justify-center rounded-sm p-1 transition-colors disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B579A] ${
        active
          ? 'bg-[#CDE1F7] dark:bg-[#2B579A]/50 text-[#1E3F72] dark:text-blue-200 ring-1 ring-[#9BBCE4]'
          : 'text-[#333333] dark:text-slate-200 hover:bg-[#E1EBF7] dark:hover:bg-slate-700'
      } ${className}`}
    >
      {children}
    </button>
  );
}

function LargeBtn({
  icon,
  label,
  active = false,
  onClick,
  title,
}: {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  onClick: () => void;
  title?: string;
}) {
  return (
    <button
      type="button"
      title={title || label}
      aria-label={title || label}
      aria-pressed={active}
      onClick={onClick}
      className={`flex flex-col items-center justify-center gap-1 rounded-sm px-2 py-1 text-[10.5px] leading-tight min-w-[46px] h-[60px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B579A] ${
        active
          ? 'bg-[#CDE1F7] dark:bg-[#2B579A]/50 text-[#1E3F72] dark:text-blue-200 ring-1 ring-[#9BBCE4]'
          : 'text-[#262626] dark:text-slate-200 hover:bg-[#E1EBF7] dark:hover:bg-slate-700'
      }`}
    >
      {icon}
      <span className="whitespace-nowrap">{label}</span>
    </button>
  );
}

export default function RibbonToolbar(props: RibbonToolbarProps) {
  const {
    editor,
    doc,
    activeTab,
    collapsed,
    customFonts,
    viewMode,
    pageDisplayMode,
    showRuler,
    showFormattingMarks,
    zoom,
    formatPainterActive,
  } = props;

  const imgInputRef = useRef<HTMLInputElement>(null);
  const highlightBtnRef = useRef<HTMLButtonElement>(null);
  const textColorBtnRef = useRef<HTMLButtonElement>(null);
  const lineSpacingBtnRef = useRef<HTMLButtonElement>(null);
  const tableBtnRef = useRef<HTMLDivElement>(null);
  const shapeBtnRef = useRef<HTMLDivElement>(null);
  const [showTextColor, setShowTextColor] = useState(false);
  const [showHighlight, setShowHighlight] = useState(false);
  const [showTablePicker, setShowTablePicker] = useState(false);
  const [tableHover, setTableHover] = useState<{ r: number; c: number }>({ r: 3, c: 3 });
  const [showShapeMenu, setShowShapeMenu] = useState(false);
  const [showLineSpacingMenu, setShowLineSpacingMenu] = useState(false);
  const [activeColor, setActiveColor] = useState('#DC2626');
  const [activeHighlight, setActiveHighlight] = useState('#FEF08A');

  if (collapsed) return null;

  const attrsTextStyle = editor?.getAttributes('textStyle') ?? {};
  const currentFont =
    (attrsTextStyle.fontFamily as string)?.replace(/['"]/g, '').split(',')[0] ||
    doc.defaultPersianFont;
  const currentFontSize = parseFloat(String(attrsTextStyle.fontSize || doc.defaultFontSize)) || doc.defaultFontSize;
  const currentWeight = Number(attrsTextStyle.fontWeight) || (editor?.isActive('bold') ? 700 : 400);
  const inTable = Boolean(editor?.isActive('table'));

  const handleStepFontSize = (delta: number) => {
    if (!editor) return;
    const next = Math.max(8, Math.min(72, Math.round((currentFontSize + delta) * 2) / 2));
    editor.chain().focus().setFontSize(`${next}pt`).run();
  };

  const handlePaste = async () => {
    if (!editor) return;
    try {
      const txt = await navigator.clipboard.readText();
      if (txt) editor.chain().focus().insertContent(txt).run();
    } catch {
      document.execCommand('paste');
    }
  };

  const handleCopy = () => {
    if (!editor) return;
    const { from, to } = editor.state.selection;
    const selected = editor.state.doc.textBetween(from, to, '\n');
    if (selected && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(selected);
    } else {
      document.execCommand('copy');
    }
  };

  const handleCut = () => {
    if (!editor) return;
    handleCopy();
    editor.chain().focus().deleteSelection().run();
  };

  return (
    <div
      className="relative z-30 border-b border-[#D2D2D2] dark:border-slate-700 bg-[#F3F3F3] dark:bg-[#252526] text-[#262626] dark:text-slate-100 select-none"
      dir="rtl"
    >
      <input
        ref={imgInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) props.onInsertImageFile(f);
          if (imgInputRef.current) imgInputRef.current.value = '';
        }}
      />

      {/* Scrollable Ribbon Strip */}
      <div className="flex items-stretch overflow-x-auto px-2 py-1.5 min-h-[88px] scrollbar-thin">
        {/* ==================== HOME TAB ==================== */}
        {activeTab === 'home' && (
          <>
            {/* Clipboard Group */}
            <RibbonGroup title="حافظه">
              <LargeBtn
                icon={<Clipboard className="h-5 w-5 text-[#2B579A]" />}
                label="چسباندن"
                title="چسباندن از حافظه (Ctrl/Cmd+V)"
                onClick={handlePaste}
              />
              <div className="flex flex-col gap-0.5">
                <button
                  type="button"
                  onClick={handleCut}
                  className="flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-[11px] hover:bg-[#E1EBF7] dark:hover:bg-slate-700"
                  title="برش (Ctrl/Cmd+X)"
                >
                  <Scissors className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300" />
                  <span>برش</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-[11px] hover:bg-[#E1EBF7] dark:hover:bg-slate-700"
                  title="کپی (Ctrl/Cmd+C)"
                >
                  <Copy className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300" />
                  <span>کپی</span>
                </button>
                <button
                  type="button"
                  onClick={props.onToggleFormatPainter}
                  className={`flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-[11px] ${
                    formatPainterActive
                      ? 'bg-[#CDE1F7] text-[#1E3F72] font-semibold'
                      : 'hover:bg-[#E1EBF7] dark:hover:bg-slate-700'
                  }`}
                  title="کپی قالب‌بندی متن (Format Painter)"
                >
                  <Paintbrush className="h-3.5 w-3.5 text-amber-600" />
                  <span>قلم‌مو</span>
                </button>
              </div>
            </RibbonGroup>

            {/* Font Group */}
            <RibbonGroup title="فونت">
              <div className="flex flex-col gap-1.5">
                {/* Top row: Font Picker + Size + Grow/Shrink + LetterSpacing + Clear */}
                <div className="flex items-center gap-1">
                  <FontPicker
                    currentFont={currentFont}
                    currentWeight={currentWeight}
                    customFonts={customFonts}
                    onSelectFont={(fam) => {
                      ensureFontLoaded(fam);
                      editor?.chain().focus().setFontFamily(fam).run();
                    }}
                    onSelectWeight={(w) => {
                      editor?.chain().focus().setFontWeight(String(w)).run();
                    }}
                    onSetDocPersianDefault={(fam) => {
                      ensureFontLoaded(fam);
                      props.onUpdateDoc({ defaultPersianFont: fam });
                    }}
                    onSetDocEnglishDefault={(fam) => {
                      ensureFontLoaded(fam);
                      props.onUpdateDoc({ defaultEnglishFont: fam });
                    }}
                    onCustomFontAdded={props.onCustomFontAdded}
                  />

                  <select
                    value={FONT_SIZES.includes(currentFontSize) ? currentFontSize : 12}
                    onChange={(e) =>
                      editor?.chain().focus().setFontSize(`${e.target.value}pt`).run()
                    }
                    title="اندازه فونت (pt)"
                    className="h-[24px] w-14 rounded-sm border border-[#BDBDBD] dark:border-slate-600 bg-white dark:bg-slate-800 px-1 text-xs focus:border-[#2B579A] focus:outline-none"
                  >
                    {FONT_SIZES.map((sz) => (
                      <option key={sz} value={sz}>
                        {sz}
                      </option>
                    ))}
                  </select>

                  <IconBtn title="بزرگ کردن فونت" onClick={() => handleStepFontSize(1)}>
                    <span className="text-xs font-bold leading-none">A▲</span>
                  </IconBtn>
                  <IconBtn title="کوچک کردن فونت" onClick={() => handleStepFontSize(-1)}>
                    <span className="text-[10px] font-bold leading-none">A▼</span>
                  </IconBtn>
                  <IconBtn
                    title="حذف تمام قالب‌بندی‌های متن انتخاب‌شده"
                    onClick={() => editor?.chain().focus().unsetAllMarks().clearNodes().run()}
                  >
                    <Eraser className="h-3.5 w-3.5 text-rose-600" />
                  </IconBtn>
                </div>

                {/* Bottom row: B I U S x2 x^2 Highlight Color LetterSpacing ZWNJ */}
                <div className="flex items-center gap-0.5">
                  <IconBtn
                    active={editor?.isActive('bold')}
                    title="ضخیم (Ctrl/Cmd+B)"
                    onClick={() => editor?.chain().focus().toggleBold().run()}
                  >
                    <Bold className="h-3.5 w-3.5" />
                  </IconBtn>
                  <IconBtn
                    active={editor?.isActive('italic')}
                    title="مورب (Ctrl/Cmd+I)"
                    onClick={() => editor?.chain().focus().toggleItalic().run()}
                  >
                    <Italic className="h-3.5 w-3.5" />
                  </IconBtn>
                  <IconBtn
                    active={editor?.isActive('underline')}
                    title="زیرخط (Ctrl/Cmd+U)"
                    onClick={() => editor?.chain().focus().toggleUnderline().run()}
                  >
                    <Underline className="h-3.5 w-3.5" />
                  </IconBtn>
                  <IconBtn
                    active={editor?.isActive('strike')}
                    title="خط‌خورده"
                    onClick={() => editor?.chain().focus().toggleStrike().run()}
                  >
                    <Strikethrough className="h-3.5 w-3.5" />
                  </IconBtn>
                  <IconBtn
                    active={editor?.isActive('subscript')}
                    title="زیرنویس (Subscript)"
                    onClick={() => editor?.chain().focus().toggleSubscript().run()}
                  >
                    <Subscript className="h-3.5 w-3.5" />
                  </IconBtn>
                  <IconBtn
                    active={editor?.isActive('superscript')}
                    title="بالانویس (Superscript)"
                    onClick={() => editor?.chain().focus().toggleSuperscript().run()}
                  >
                    <Superscript className="h-3.5 w-3.5" />
                  </IconBtn>

                  <span className="mx-1 h-4 w-px bg-slate-300 dark:bg-slate-600" />

                  {/* Highlight Color Picker */}
                  <div className="relative">
                    <button
                      ref={highlightBtnRef}
                      type="button"
                      aria-haspopup="true"
                      aria-expanded={showHighlight}
                      aria-label="رنگ هایلایت متن"
                      onClick={() => {
                        setShowHighlight((v) => !v);
                        setShowTextColor(false);
                      }}
                      title="هایلایت متن"
                      className="flex items-center gap-0.5 rounded-sm px-1 py-0.5 hover:bg-[#E1EBF7] dark:hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B579A]"
                    >
                      <div className="flex flex-col items-center">
                        <Highlighter className="h-3.5 w-3.5" />
                        <span
                          className="h-1 w-3.5 rounded-xs"
                          style={{
                            backgroundColor:
                              activeHighlight === 'transparent' ? '#FEF08A' : activeHighlight,
                          }}
                        />
                      </div>
                      <ChevronDown className="h-2.5 w-2.5 text-slate-500" />
                    </button>
                    <FloatingPopover
                      open={showHighlight}
                      anchorRef={highlightBtnRef}
                      onClose={() => setShowHighlight(false)}
                      minWidth={160}
                      maxWidth={190}
                      ariaLabel="انتخاب رنگ هایلایت"
                      className="p-2"
                    >
                      <div className="mb-1.5 text-[10.5px] font-semibold text-slate-500">رنگ هایلایت متن:</div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {HIGHLIGHT_COLORS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => {
                              setActiveHighlight(c);
                              if (c === 'transparent') {
                                editor?.chain().focus().unsetHighlight().run();
                              } else {
                                editor?.chain().focus().setHighlight({ color: c }).run();
                              }
                              setShowHighlight(false);
                            }}
                            className="h-6 w-full rounded border border-slate-300 hover:scale-105 transition-transform text-xs"
                            style={{ backgroundColor: c === 'transparent' ? '#ffffff' : c }}
                            title={c === 'transparent' ? 'حذف هایلایت' : c}
                          >
                            {c === 'transparent' ? '×' : ''}
                          </button>
                        ))}
                      </div>
                    </FloatingPopover>
                  </div>

                  {/* Text Color Picker */}
                  <div className="relative">
                    <button
                      ref={textColorBtnRef}
                      type="button"
                      aria-haspopup="true"
                      aria-expanded={showTextColor}
                      aria-label="رنگ متن"
                      onClick={() => {
                        setShowTextColor((v) => !v);
                        setShowHighlight(false);
                      }}
                      title="رنگ متن"
                      className="flex items-center gap-0.5 rounded-sm px-1 py-0.5 hover:bg-[#E1EBF7] dark:hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B579A]"
                    >
                      <div className="flex flex-col items-center">
                        <Type className="h-3.5 w-3.5" />
                        <span
                          className="h-1 w-3.5 rounded-xs"
                          style={{ backgroundColor: activeColor }}
                        />
                      </div>
                      <ChevronDown className="h-2.5 w-2.5 text-slate-500" />
                    </button>
                    <FloatingPopover
                      open={showTextColor}
                      anchorRef={textColorBtnRef}
                      onClose={() => setShowTextColor(false)}
                      minWidth={190}
                      maxWidth={220}
                      ariaLabel="انتخاب رنگ متن"
                      className="p-2.5 space-y-2"
                    >
                      <div className="text-[10.5px] font-semibold text-slate-500">رنگ متن:</div>
                      <div className="grid grid-cols-6 gap-1.5">
                        {TEXT_COLORS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => {
                              setActiveColor(c);
                              editor?.chain().focus().setColor(c).run();
                              setShowTextColor(false);
                            }}
                            className="h-5 w-5 rounded border border-slate-300 hover:scale-110 transition-transform"
                            style={{ backgroundColor: c }}
                            title={c}
                          />
                        ))}
                      </div>
                      <label className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200 dark:border-slate-700 text-[10.5px] text-slate-600 dark:text-slate-300">
                        <span>رنگ دلخواه:</span>
                        <input
                          type="color"
                          value={activeColor}
                          onChange={(e) => {
                            setActiveColor(e.target.value);
                            editor?.chain().focus().setColor(e.target.value).run();
                          }}
                          className="h-6 w-12 cursor-pointer rounded border"
                        />
                      </label>
                    </FloatingPopover>
                  </div>

                  {/* Letter Spacing */}
                  <select
                    onChange={(e) => {
                      const val = e.target.value;
                      if (!val) editor?.chain().focus().unsetLetterSpacing().run();
                      else editor?.chain().focus().setLetterSpacing(val).run();
                    }}
                    defaultValue=""
                    title="فاصله حروف"
                    className="mr-1 h-[22px] rounded-sm border border-[#BDBDBD] dark:border-slate-600 bg-white dark:bg-slate-800 px-1 text-[10px]"
                  >
                    <option value="">فاصله حروف</option>
                    <option value="0em">عادی</option>
                    <option value="0.03em">کمی باز</option>
                    <option value="0.08em">باز</option>
                    <option value="0.14em">خیلی باز</option>
                  </select>

                  <IconBtn
                    title="درج نیم‌فاصله فارسی (ZWNJ)"
                    onClick={() => editor?.chain().focus().insertContent(ZWNJ).run()}
                  >
                    <span className="text-[10px] font-semibold px-0.5">نیم‌فاصله</span>
                  </IconBtn>
                </div>
              </div>
            </RibbonGroup>

            {/* Paragraph Group */}
            <RibbonGroup title="پاراگراف">
              <div className="flex flex-col gap-1.5">
                {/* Top row: Lists, Indents, Direction RTL/LTR, Formatting marks */}
                <div className="flex items-center gap-0.5">
                  <IconBtn
                    active={editor?.isActive('bulletList')}
                    title="فهرست نشانه‌دار"
                    onClick={() => editor?.chain().focus().toggleBulletList().run()}
                  >
                    <List className="h-3.5 w-3.5" />
                  </IconBtn>
                  <IconBtn
                    active={editor?.isActive('orderedList')}
                    title="فهرست شماره‌دار"
                    onClick={() => editor?.chain().focus().toggleOrderedList().run()}
                  >
                    <ListOrdered className="h-3.5 w-3.5" />
                  </IconBtn>
                  <IconBtn
                    title="افزایش سطح فهرست چندسطحی"
                    onClick={() => {
                      if (editor?.can().sinkListItem('listItem')) {
                        editor.chain().focus().sinkListItem('listItem').run();
                      } else {
                        editor?.chain().focus().increaseIndent().run();
                      }
                    }}
                  >
                    <ListTree className="h-3.5 w-3.5" />
                  </IconBtn>

                  <span className="mx-0.5 h-4 w-px bg-slate-300 dark:bg-slate-600" />

                  <IconBtn
                    title="افزایش تورفتگی"
                    onClick={() => editor?.chain().focus().increaseIndent().run()}
                  >
                    <IndentIncrease className="h-3.5 w-3.5" />
                  </IconBtn>
                  <IconBtn
                    title="کاهش تورفتگی"
                    onClick={() => editor?.chain().focus().decreaseIndent().run()}
                  >
                    <IndentDecrease className="h-3.5 w-3.5" />
                  </IconBtn>

                  <span className="mx-0.5 h-4 w-px bg-slate-300 dark:bg-slate-600" />

                  <IconBtn
                    active={editor?.getAttributes('paragraph').dir === 'rtl' || doc.defaultDirection === 'rtl'}
                    title="جهت پاراگراف راست‌به‌چپ (فارسی - RTL)"
                    onClick={() => editor?.chain().focus().setDirection('rtl').run()}
                  >
                    <span className="text-[10px] font-bold px-0.5">RTL</span>
                  </IconBtn>
                  <IconBtn
                    active={editor?.getAttributes('paragraph').dir === 'ltr'}
                    title="جهت پاراگراف چپ‌به‌راست (انگلیسی - LTR)"
                    onClick={() => editor?.chain().focus().setDirection('ltr').run()}
                  >
                    <span className="text-[10px] font-bold px-0.5">LTR</span>
                  </IconBtn>

                  <IconBtn
                    active={showFormattingMarks}
                    title="نمایش یا مخفی‌سازی علائم قالب‌بندی (¶)"
                    onClick={props.onToggleFormattingMarks}
                  >
                    <Pilcrow className="h-3.5 w-3.5" />
                  </IconBtn>
                </div>

                {/* Bottom row: Alignments, Line spacing, Shading, Persian Normalize */}
                <div className="flex items-center gap-0.5">
                  <IconBtn
                    active={editor?.isActive({ textAlign: 'right' })}
                    title="راست‌چین"
                    onClick={() => editor?.chain().focus().setTextAlign('right').run()}
                  >
                    <AlignRight className="h-3.5 w-3.5" />
                  </IconBtn>
                  <IconBtn
                    active={editor?.isActive({ textAlign: 'center' })}
                    title="وسط‌چین"
                    onClick={() => editor?.chain().focus().setTextAlign('center').run()}
                  >
                    <AlignCenter className="h-3.5 w-3.5" />
                  </IconBtn>
                  <IconBtn
                    active={editor?.isActive({ textAlign: 'left' })}
                    title="چپ‌چین"
                    onClick={() => editor?.chain().focus().setTextAlign('left').run()}
                  >
                    <AlignLeft className="h-3.5 w-3.5" />
                  </IconBtn>
                  <IconBtn
                    active={editor?.isActive({ textAlign: 'justify' })}
                    title="تراز دوطرفه (Justify)"
                    onClick={() => editor?.chain().focus().setTextAlign('justify').run()}
                  >
                    <AlignJustify className="h-3.5 w-3.5" />
                  </IconBtn>

                  <span className="mx-0.5 h-4 w-px bg-slate-300 dark:bg-slate-600" />

                  {/* Line & Paragraph Spacing Dropdown */}
                  <div className="relative">
                    <button
                      ref={lineSpacingBtnRef}
                      type="button"
                      aria-haspopup="menu"
                      aria-expanded={showLineSpacingMenu}
                      onClick={() => setShowLineSpacingMenu((v) => !v)}
                      title="فاصله خطوط و فاصله قبل/بعد پاراگراف"
                      className="flex items-center gap-0.5 rounded-sm px-1.5 py-0.5 text-[10.5px] hover:bg-[#E1EBF7] dark:hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2B579A]"
                    >
                      <span>فاصله خطوط</span>
                      <ChevronDown className="h-2.5 w-2.5" />
                    </button>
                    <FloatingPopover
                      open={showLineSpacingMenu}
                      anchorRef={lineSpacingBtnRef}
                      onClose={() => setShowLineSpacingMenu(false)}
                      minWidth={195}
                      maxWidth={220}
                      role="menu"
                      ariaLabel="فاصله خطوط و پاراگراف"
                      className="p-1.5 text-xs space-y-1"
                    >
                      <div className="px-2 py-0.5 text-[10px] font-semibold text-slate-400">
                        فاصله خطوط (Line Height):
                      </div>
                      {['1.15', '1.5', '1.8', '2.0', '2.5'].map((lh) => (
                        <button
                          key={lh}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            editor?.chain().focus().setLineHeight(lh).run();
                            setShowLineSpacingMenu(false);
                          }}
                          className="block w-full rounded px-2 py-1.5 text-right hover:bg-blue-50 dark:hover:bg-slate-800"
                        >
                          فاصله {lh} برابر
                        </button>
                      ))}
                      <div className="border-t border-slate-200 dark:border-slate-700 pt-1">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            editor?.chain().focus().setParagraphSpacing('10pt', '10pt').run();
                            setShowLineSpacingMenu(false);
                          }}
                          className="block w-full rounded px-2 py-1.5 text-right hover:bg-blue-50 dark:hover:bg-slate-800"
                        >
                          افزودن فاصله قبل و بعد پاراگراف
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            editor?.chain().focus().setParagraphSpacing('0pt', '0pt').run();
                            setShowLineSpacingMenu(false);
                          }}
                          className="block w-full rounded px-2 py-1.5 text-right hover:bg-blue-50 dark:hover:bg-slate-800"
                        >
                          حذف فاصله قبل و بعد پاراگراف
                        </button>
                      </div>
                    </FloatingPopover>
                  </div>

                  {/* Paragraph Shading */}
                  <IconBtn
                    title="سایه پس‌زمینه پاراگراف"
                    onClick={() => {
                      const curr = editor?.getAttributes('paragraph').shading;
                      editor?.chain().focus().setParagraphShading(curr ? null : '#eef4fb').run();
                    }}
                  >
                    <PaintBucket className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300" />
                  </IconBtn>

                  {/* Digit Mode & Persian Standardizer */}
                  <select
                    value={doc.digitMode}
                    onChange={(e) => props.onConvertDigits(e.target.value as DigitMode)}
                    title="مدیریت اعداد فارسی/انگلیسی سند"
                    className="h-[22px] rounded-sm border border-[#BDBDBD] dark:border-slate-600 bg-white dark:bg-slate-800 px-1 text-[10px]"
                  >
                    <option value="persian">اعداد فارسی (۱۲۳)</option>
                    <option value="english">اعداد انگلیسی (123)</option>
                    <option value="auto">اعداد خودکار</option>
                  </select>
                </div>
              </div>
            </RibbonGroup>

            {/* Styles Gallery (Exact visual match to Microsoft Word screenshot!) */}
            <RibbonGroup title="سبک‌ها (Styles)">
              <div className="flex items-center gap-1 rounded-sm border border-[#C6C6C6] dark:border-slate-600 bg-white dark:bg-slate-900 p-1 max-w-[330px] overflow-x-auto">
                {doc.customStyles.slice(0, 8).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => props.onApplyStyle(st)}
                    className="flex flex-col items-center justify-center rounded-sm border border-transparent px-2 py-0.5 hover:border-[#9BBCE4] hover:bg-[#EAF2FC] dark:hover:bg-slate-800 shrink-0 min-w-[60px] h-[48px]"
                    title={`اعمال سبک ${st.labelFa} (${st.name})`}
                  >
                    <span
                      className="leading-tight truncate max-w-[62px]"
                      style={{
                        fontFamily: buildCssFontStack(st.fontFamily),
                        fontSize: `${Math.min(14, Math.max(10, st.fontSize * 0.72))}px`,
                        fontWeight: st.fontWeight,
                        fontStyle: st.italic ? 'italic' : 'normal',
                        color: st.color,
                      }}
                    >
                      آب‌پ‌ت
                    </span>
                    <span className="mt-0.5 text-[9.5px] text-slate-600 dark:text-slate-300 truncate max-w-[62px]">
                      {st.labelFa}
                    </span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={props.onOpenStyleEditor}
                  title="ساخت استایل اختصاصی جدید"
                  className="flex flex-col items-center justify-center rounded-sm border border-dashed border-slate-300 px-2 h-[48px] text-[9.5px] text-[#2B579A] hover:bg-blue-50 shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>جدید</span>
                </button>
              </div>
            </RibbonGroup>

            {/* Editing Group */}
            <RibbonGroup title="ویرایش">
              <div className="flex flex-col gap-0.5">
                <button
                  type="button"
                  onClick={() => props.onOpenFindReplace(false)}
                  className="flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-[11px] hover:bg-[#E1EBF7] dark:hover:bg-slate-700"
                  title="جست‌وجو (Ctrl/Cmd+F)"
                >
                  <Search className="h-3.5 w-3.5 text-[#2B579A]" />
                  <span>جست‌وجو</span>
                </button>
                <button
                  type="button"
                  onClick={() => props.onOpenFindReplace(true)}
                  className="flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-[11px] hover:bg-[#E1EBF7] dark:hover:bg-slate-700"
                  title="جایگزینی (Ctrl/Cmd+H)"
                >
                  <Replace className="h-3.5 w-3.5 text-[#2B579A]" />
                  <span>جایگزینی</span>
                </button>
                <button
                  type="button"
                  onClick={() => editor?.chain().focus().selectAll().run()}
                  className="flex items-center gap-1.5 rounded-sm px-2 py-0.5 text-[11px] hover:bg-[#E1EBF7] dark:hover:bg-slate-700"
                  title="انتخاب همه (Ctrl/Cmd+A)"
                >
                  <CheckSquare className="h-3.5 w-3.5 text-slate-600 dark:text-slate-300" />
                  <span>انتخاب همه</span>
                </button>
              </div>
            </RibbonGroup>
          </>
        )}

        {/* ==================== INSERT TAB ==================== */}
        {activeTab === 'insert' && (
          <>
            <RibbonGroup title="صفحات">
              <LargeBtn
                icon={<SeparatorHorizontal className="h-5 w-5 text-[#2B579A]" />}
                label="شکست صفحه"
                onClick={() => editor?.chain().focus().insertPageBreak().run()}
              />
              <LargeBtn
                icon={<Columns className="h-5 w-5 text-[#2B579A]" />}
                label="شکست بخش"
                onClick={() => editor?.chain().focus().insertSectionBreak(doc.pageSetup.columns).run()}
              />
            </RibbonGroup>

            {/* Table Group (including dynamic Table editing tools when inside a table!) */}
            <RibbonGroup title="جدول">
              <div ref={tableBtnRef} className="relative">
                <LargeBtn
                  icon={<TableIcon className="h-5 w-5 text-[#2B579A]" />}
                  label="درج جدول"
                  active={showTablePicker}
                  onClick={() => setShowTablePicker((v) => !v)}
                />
                <FloatingPopover
                  open={showTablePicker}
                  anchorRef={tableBtnRef}
                  onClose={() => setShowTablePicker(false)}
                  minWidth={220}
                  maxWidth={240}
                  ariaLabel="انتخاب ابعاد جدول"
                  className="p-3"
                >
                  <div className="mb-2 text-center text-xs font-semibold text-[#2B579A]">
                    جدول {tableHover.r} سطر × {tableHover.c} ستون
                  </div>
                  <div className="grid grid-cols-6 gap-1" dir="ltr">
                    {Array.from({ length: 36 }, (_, i) => {
                      const r = Math.floor(i / 6) + 1;
                      const c = (i % 6) + 1;
                      const active = r <= tableHover.r && c <= tableHover.c;
                      return (
                        <button
                          key={i}
                          type="button"
                          aria-label={`درج جدول ${r} در ${c}`}
                          onMouseEnter={() => setTableHover({ r, c })}
                          onClick={() => {
                            editor
                              ?.chain()
                              .focus()
                              .insertTable({ rows: r, cols: c, withHeaderRow: true })
                              .run();
                            setShowTablePicker(false);
                          }}
                          className={`h-6 w-7 rounded-xs border transition-colors ${
                            active
                              ? 'border-[#2B579A] bg-blue-200 dark:bg-blue-800'
                              : 'border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800'
                          }`}
                        />
                      );
                    })}
                  </div>
                </FloatingPopover>
              </div>

              {inTable && (
                <div className="grid grid-cols-2 gap-1 text-[10.5px] pr-1">
                  <button
                    type="button"
                    onClick={() => editor?.chain().focus().addRowAfter().run()}
                    className="rounded border border-slate-300 bg-white dark:bg-slate-800 px-1.5 py-0.5 hover:bg-blue-50"
                  >
                    + سطر
                  </button>
                  <button
                    type="button"
                    onClick={() => editor?.chain().focus().addColumnAfter().run()}
                    className="rounded border border-slate-300 bg-white dark:bg-slate-800 px-1.5 py-0.5 hover:bg-blue-50"
                  >
                    + ستون
                  </button>
                  <button
                    type="button"
                    onClick={() => editor?.chain().focus().deleteRow().run()}
                    className="rounded border border-slate-300 bg-white dark:bg-slate-800 px-1.5 py-0.5 hover:bg-red-50 text-red-600"
                  >
                    - سطر
                  </button>
                  <button
                    type="button"
                    onClick={() => editor?.chain().focus().deleteColumn().run()}
                    className="rounded border border-slate-300 bg-white dark:bg-slate-800 px-1.5 py-0.5 hover:bg-red-50 text-red-600"
                  >
                    - ستون
                  </button>
                  <button
                    type="button"
                    onClick={() => editor?.chain().focus().mergeCells().run()}
                    className="rounded border border-slate-300 bg-white dark:bg-slate-800 px-1.5 py-0.5 hover:bg-blue-50"
                  >
                    ادغام سلول
                  </button>
                  <button
                    type="button"
                    onClick={() => editor?.chain().focus().splitCell().run()}
                    className="rounded border border-slate-300 bg-white dark:bg-slate-800 px-1.5 py-0.5 hover:bg-blue-50"
                  >
                    تقسیم سلول
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      editor?.chain().focus().setCellAttribute('backgroundColor', '#e8eef7').run()
                    }
                    className="rounded border border-slate-300 bg-white dark:bg-slate-800 px-1.5 py-0.5 hover:bg-blue-50"
                  >
                    رنگ سلول
                  </button>
                  <button
                    type="button"
                    onClick={() => editor?.chain().focus().deleteTable().run()}
                    className="rounded border border-red-300 bg-red-50 px-1.5 py-0.5 text-red-700"
                  >
                    حذف جدول
                  </button>
                </div>
              )}
            </RibbonGroup>

            {/* Illustrations: Image, Shapes, Line, TextBox */}
            <RibbonGroup title="تصاویر و اشکال">
              <LargeBtn
                icon={<ImageIcon className="h-5 w-5 text-emerald-700" />}
                label="تصویر"
                onClick={() => imgInputRef.current?.click()}
              />
              <div ref={shapeBtnRef} className="relative">
                <LargeBtn
                  icon={<Shapes className="h-5 w-5 text-[#2B579A]" />}
                  label="اشکال"
                  active={showShapeMenu}
                  onClick={() => setShowShapeMenu((v) => !v)}
                />
                <FloatingPopover
                  open={showShapeMenu}
                  anchorRef={shapeBtnRef}
                  onClose={() => setShowShapeMenu(false)}
                  minWidth={170}
                  maxWidth={200}
                  role="menu"
                  ariaLabel="درج شکل"
                  className="p-1.5 text-xs space-y-1"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      editor?.chain().focus().insertShape('rectangle', '#e8eef7', '#2B579A', 'کادر مستطیلی').run();
                      setShowShapeMenu(false);
                    }}
                    className="block w-full rounded px-2.5 py-1.5 text-right hover:bg-blue-50 dark:hover:bg-slate-800"
                  >
                    مستطیل
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      editor?.chain().focus().insertShape('rounded', '#ecfdf5', '#047857', 'کادر گرد').run();
                      setShowShapeMenu(false);
                    }}
                    className="block w-full rounded px-2.5 py-1.5 text-right hover:bg-blue-50 dark:hover:bg-slate-800"
                  >
                    مستطیل گوشه‌گرد
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      editor?.chain().focus().insertShape('circle', '#fef3c7', '#d97706', 'دایره').run();
                      setShowShapeMenu(false);
                    }}
                    className="block w-full rounded px-2.5 py-1.5 text-right hover:bg-blue-50 dark:hover:bg-slate-800"
                  >
                    دایره / بیضی
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      editor?.chain().focus().insertShape('line', 'transparent', '#2B579A', '').run();
                      setShowShapeMenu(false);
                    }}
                    className="block w-full rounded px-2.5 py-1.5 text-right hover:bg-blue-50 dark:hover:bg-slate-800"
                  >
                    خط جداکننده
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      editor?.chain().focus().insertShape('arrow', 'transparent', '#2B579A', '').run();
                      setShowShapeMenu(false);
                    }}
                    className="block w-full rounded px-2.5 py-1.5 text-right hover:bg-blue-50 dark:hover:bg-slate-800"
                  >
                    فلش افقی
                  </button>
                </FloatingPopover>
              </div>
              <LargeBtn
                icon={<Square className="h-5 w-5 text-indigo-600" />}
                label="کادر متنی"
                onClick={() => editor?.chain().focus().insertTextBox().run()}
              />
              <LargeBtn
                icon={<Minus className="h-5 w-5 text-slate-600" />}
                label="خط افقی"
                onClick={() => editor?.chain().focus().setHorizontalRule().run()}
              />
            </RibbonGroup>

            {/* Header, Footer, Page Number */}
            <RibbonGroup title="سربرگ و پابرگ">
              <LargeBtn
                icon={<FileText className="h-5 w-5 text-[#2B579A]" />}
                label="سربرگ"
                active={doc.headerFooter.enabled}
                onClick={() => props.onOpenHeaderFooter('header')}
              />
              <LargeBtn
                icon={<FileText className="h-5 w-5 text-sky-700" />}
                label="پابرگ"
                active={doc.headerFooter.enabled}
                onClick={() => props.onOpenHeaderFooter('footer')}
              />
              <LargeBtn
                icon={<Hash className="h-5 w-5 text-[#2B579A]" />}
                label="شماره صفحه"
                onClick={() => {
                  props.onUpdateDoc({
                    headerFooter: {
                      ...doc.headerFooter,
                      enabled: true,
                      footer: {
                        ...doc.headerFooter.footer,
                        showPageNumber: true,
                        showTotalPages: true,
                      },
                    },
                  });
                }}
              />
            </RibbonGroup>

            {/* Links, Date (jalaliDatePicker), Symbols, Math */}
            <RibbonGroup title="پیوند، تاریخ و نمادها">
              <LargeBtn
                icon={<LinkIcon className="h-5 w-5 text-[#2B579A]" />}
                label="پیوند"
                title="درج Hyperlink (Ctrl/Cmd+K)"
                onClick={props.onOpenHyperlink}
              />
              <LargeBtn
                icon={<Calendar className="h-5 w-5 text-emerald-700" />}
                label="تاریخ شمسی"
                title="درج تاریخ شمسی با jalaliDatePicker"
                onClick={props.onOpenDateModal}
              />
              <LargeBtn
                icon={<Sigma className="h-5 w-5 text-purple-700" />}
                label="فرمول ریاضی"
                onClick={props.onOpenMath}
              />
              <LargeBtn
                icon={<Sparkles className="h-5 w-5 text-amber-600" />}
                label="نماد ویژه"
                onClick={props.onOpenSpecialChars}
              />
            </RibbonGroup>
          </>
        )}

        {/* ==================== LAYOUT TAB ==================== */}
        {activeTab === 'layout' && (
          <>
            <RibbonGroup title="تنظیمات صفحه">
              <div className="flex flex-col gap-1.5 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-600 dark:text-slate-300">کاغذ:</span>
                  <select
                    value={doc.pageSetup.paperSize}
                    onChange={(e) =>
                      props.onUpdateDoc({
                        pageSetup: { ...doc.pageSetup, paperSize: e.target.value as PaperSize },
                      })
                    }
                    className="h-6 rounded-sm border border-[#BDBDBD] dark:border-slate-600 bg-white dark:bg-slate-800 px-1.5 text-xs"
                  >
                    {(Object.keys(PAPER_DIMENSIONS_MM) as PaperSize[]).map((sz) => (
                      <option key={sz} value={sz}>
                        {sz}
                      </option>
                    ))}
                  </select>

                  <span className="text-[11px] text-slate-600 dark:text-slate-300 mr-1">جهت:</span>
                  <button
                    type="button"
                    onClick={() =>
                      props.onUpdateDoc({
                        pageSetup: { ...doc.pageSetup, orientation: 'portrait' },
                      })
                    }
                    className={`rounded-sm px-2 py-0.5 text-[11px] border ${
                      doc.pageSetup.orientation === 'portrait'
                        ? 'bg-[#CDE1F7] border-[#9BBCE4] text-[#1E3F72] font-semibold'
                        : 'bg-white dark:bg-slate-800 border-slate-300'
                    }`}
                  >
                    عمودی
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      props.onUpdateDoc({
                        pageSetup: { ...doc.pageSetup, orientation: 'landscape' },
                      })
                    }
                    className={`rounded-sm px-2 py-0.5 text-[11px] border ${
                      doc.pageSetup.orientation === 'landscape'
                        ? 'bg-[#CDE1F7] border-[#9BBCE4] text-[#1E3F72] font-semibold'
                        : 'bg-white dark:bg-slate-800 border-slate-300'
                    }`}
                  >
                    افقی
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-600 dark:text-slate-300">حاشیه:</span>
                  <select
                    onChange={(e) => {
                      const preset = MARGIN_PRESETS.find((m) => m.id === e.target.value);
                      if (preset) {
                        props.onUpdateDoc({
                          pageSetup: { ...doc.pageSetup, margins: { ...preset.margins } },
                        });
                      }
                    }}
                    defaultValue=""
                    className="h-6 rounded-sm border border-[#BDBDBD] dark:border-slate-600 bg-white dark:bg-slate-800 px-1.5 text-[11px]"
                  >
                    <option value="" disabled>
                      انتخاب الگوی حاشیه...
                    </option>
                    {MARGIN_PRESETS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <LargeBtn
                icon={<LayoutGrid className="h-5 w-5 text-[#2B579A]" />}
                label="تنظیم دقیق"
                onClick={props.onOpenPageSetup}
              />
            </RibbonGroup>

            <RibbonGroup title="ستون‌بندی و پس‌زمینه">
              <div className="flex items-center gap-1">
                {([1, 2, 3] as const).map((cols) => (
                  <button
                    key={cols}
                    type="button"
                    onClick={() =>
                      props.onUpdateDoc({ pageSetup: { ...doc.pageSetup, columns: cols } })
                    }
                    className={`rounded-sm border px-2.5 py-2 text-xs ${
                      doc.pageSetup.columns === cols
                        ? 'bg-[#CDE1F7] border-[#9BBCE4] text-[#1E3F72] font-semibold'
                        : 'bg-white dark:bg-slate-800 border-slate-300'
                    }`}
                  >
                    {cols} ستون
                  </button>
                ))}
              </div>
              <div className="flex flex-col items-center gap-1 mr-2">
                <span className="text-[10px]">رنگ صفحه</span>
                <input
                  type="color"
                  value={doc.pageSetup.backgroundColor || '#ffffff'}
                  onChange={(e) =>
                    props.onUpdateDoc({
                      pageSetup: { ...doc.pageSetup, backgroundColor: e.target.value },
                    })
                  }
                  className="h-6 w-10 cursor-pointer rounded border"
                />
              </div>
            </RibbonGroup>

            <RibbonGroup title="جهت پیش‌فرض سند">
              <LargeBtn
                icon={<AlignRight className="h-5 w-5 text-[#2B579A]" />}
                label="سند فارسی RTL"
                active={doc.defaultDirection === 'rtl'}
                onClick={() => props.onUpdateDoc({ defaultDirection: 'rtl' })}
              />
              <LargeBtn
                icon={<AlignLeft className="h-5 w-5 text-[#2B579A]" />}
                label="سند انگلیسی LTR"
                active={doc.defaultDirection === 'ltr'}
                onClick={() => props.onUpdateDoc({ defaultDirection: 'ltr' })}
              />
            </RibbonGroup>
          </>
        )}

        {/* ==================== REFERENCES TAB ==================== */}
        {activeTab === 'references' && (
          <>
            <RibbonGroup title="فهرست مطالب">
              <LargeBtn
                icon={<BookOpen className="h-5 w-5 text-[#2B579A]" />}
                label="درج فهرست"
                onClick={() => editor?.chain().focus().insertTableOfContents().run()}
              />
              <LargeBtn
                icon={<Heading className="h-5 w-5 text-emerald-700" />}
                label="به‌روزرسانی"
                onClick={props.onRefreshToc}
              />
            </RibbonGroup>

            <RibbonGroup title="پاورقی و زیرنویس">
              <LargeBtn
                icon={<FileText className="h-5 w-5 text-[#2B579A]" />}
                label="درج پاورقی"
                onClick={props.onInsertFootnote}
              />
              <LargeBtn
                icon={<FileImage className="h-5 w-5 text-sky-700" />}
                label="عنوان تصویر"
                onClick={() => props.onInsertCaption('تصویر')}
              />
              <LargeBtn
                icon={<TableIcon className="h-5 w-5 text-sky-700" />}
                label="عنوان جدول"
                onClick={() => props.onInsertCaption('جدول')}
              />
            </RibbonGroup>

            <RibbonGroup title="ارجاعات داخلی">
              <LargeBtn
                icon={<Bookmark className="h-5 w-5 text-amber-600" />}
                label="نشانک (Bookmark)"
                onClick={props.onInsertBookmark}
              />
            </RibbonGroup>
          </>
        )}

        {/* ==================== REVIEW TAB ==================== */}
        {activeTab === 'review' && (
          <>
            <RibbonGroup title="بازبینی فارسی و نگارش">
              <LargeBtn
                icon={<SpellCheck className="h-5 w-5 text-[#2B579A]" />}
                label="بررسی نگارش"
                onClick={props.onOpenSpellPanel}
              />
              <LargeBtn
                icon={<Sparkles className="h-5 w-5 text-emerald-700" />}
                label="اصلاح ی/ک و نیم‌فاصله"
                onClick={props.onNormalizePersianDoc}
              />
            </RibbonGroup>

            <RibbonGroup title="دیدگاه و تغییرات">
              <LargeBtn
                icon={<MessageSquarePlus className="h-5 w-5 text-amber-600" />}
                label="ثبت دیدگاه"
                onClick={props.onAddCommentFromSelection}
              />
              <LargeBtn
                icon={<FileText className="h-5 w-5 text-[#2B579A]" />}
                label={`دیدگاه‌ها (${doc.comments.length})`}
                onClick={props.onOpenCommentsPanel}
              />
              <LargeBtn
                icon={<CheckSquare className="h-5 w-5 text-indigo-600" />}
                label="ردیابی تغییرات"
                active={Boolean(doc.trackChangesEnabled)}
                onClick={() =>
                  props.onUpdateDoc({ trackChangesEnabled: !doc.trackChangesEnabled })
                }
              />
            </RibbonGroup>

            <RibbonGroup title="جست‌وجو">
              <LargeBtn
                icon={<Search className="h-5 w-5 text-[#2B579A]" />}
                label="جست‌وجو و جایگزینی"
                onClick={() => props.onOpenFindReplace(true)}
              />
            </RibbonGroup>
          </>
        )}

        {/* ==================== VIEW TAB ==================== */}
        {activeTab === 'view' && (
          <>
            <RibbonGroup title="نمای سند">
              <LargeBtn
                icon={<FileText className="h-5 w-5 text-[#2B579A]" />}
                label="نمای چاپ (A4)"
                active={viewMode === 'print'}
                onClick={() => props.onChangeViewMode('print')}
              />
              <LargeBtn
                icon={<BookOpen className="h-5 w-5 text-sky-700" />}
                label="نمای وب"
                active={viewMode === 'web'}
                onClick={() => props.onChangeViewMode('web')}
              />
              <LargeBtn
                icon={<Maximize2 className="h-5 w-5 text-slate-700 dark:text-slate-200" />}
                label="تمام‌صفحه"
                onClick={props.onToggleFullscreen}
              />
            </RibbonGroup>

            <RibbonGroup title="نمایش">
              <LargeBtn
                icon={<Ruler className="h-5 w-5 text-[#2B579A]" />}
                label="خط‌کش"
                active={showRuler}
                onClick={props.onToggleRuler}
              />
              <LargeBtn
                icon={<Pilcrow className="h-5 w-5 text-slate-700 dark:text-slate-200" />}
                label="علائم قالب‌بندی"
                active={showFormattingMarks}
                onClick={props.onToggleFormattingMarks}
              />
              <LargeBtn
                icon={<LayoutGrid className="h-5 w-5 text-[#2B579A]" />}
                label={pageDisplayMode === 'single' ? 'تک‌صفحه‌ای' : 'چندصفحه‌ای'}
                active={pageDisplayMode === 'multi'}
                onClick={() =>
                  props.onChangePageDisplayMode(pageDisplayMode === 'single' ? 'multi' : 'single')
                }
              />
            </RibbonGroup>

            <RibbonGroup title="بزرگ‌نمایی">
              <LargeBtn
                icon={<ZoomIn className="h-5 w-5 text-[#2B579A]" />}
                label="بزرگ‌نمایی"
                onClick={() => props.onChangeZoom(Math.min(200, zoom + 10))}
              />
              <LargeBtn
                icon={<ZoomOut className="h-5 w-5 text-[#2B579A]" />}
                label="کوچک‌نمایی"
                onClick={() => props.onChangeZoom(Math.max(50, zoom - 10))}
              />
              <LargeBtn
                icon={<FilePlus className="h-5 w-5 text-slate-700 dark:text-slate-200" />}
                label="۱۰۰٪ واقعی"
                onClick={() => props.onChangeZoom(100)}
              />
            </RibbonGroup>

            <RibbonGroup title="فایل سریع">
              <LargeBtn
                icon={<FileUp className="h-5 w-5 text-emerald-700" />}
                label="باز کردن فایل"
                onClick={props.onOpenImport}
              />
              <LargeBtn
                icon={<Download className="h-5 w-5 text-[#2B579A]" />}
                label="خروجی گرفتن"
                onClick={props.onOpenExport}
              />
              <LargeBtn
                icon={<Printer className="h-5 w-5 text-slate-700 dark:text-slate-200" />}
                label="چاپ"
                onClick={props.onPrint}
              />
            </RibbonGroup>
          </>
        )}
      </div>

      {/* Ribbon Collapse Chevron (Exact bottom-left Word button) */}
      <button
        type="button"
        onClick={props.onToggleCollapse}
        title="جمع کردن نوار ابزار Ribbon"
        className="absolute bottom-0.5 left-1.5 rounded p-0.5 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"
      >
        <ChevronUp className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
