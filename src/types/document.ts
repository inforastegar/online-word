import type { JSONContent } from '@tiptap/react';

export type PaperSize = 'A4' | 'A3' | 'A5' | 'Letter' | 'Legal';
export type PageOrientation = 'portrait' | 'landscape';
export type TextDirection = 'rtl' | 'ltr';
export type DigitMode = 'persian' | 'english' | 'auto';
export type ViewMode = 'print' | 'web' | 'read';
export type PageDisplayMode = 'single' | 'multi';
export type SaveStatus = 'saved' | 'saving' | 'error' | 'unsaved';
export type ExportFormat = 'docx' | 'pdf' | 'png' | 'jpeg' | 'webp' | 'txt' | 'html' | 'rtf' | 'odt';

export interface PageMargins {
  top: number;    // mm
  bottom: number; // mm
  right: number;  // mm
  left: number;   // mm
}

export interface PageSetup {
  paperSize: PaperSize;
  orientation: PageOrientation;
  margins: PageMargins;
  headerDistance: number; // mm from top edge
  footerDistance: number; // mm from bottom edge
  columns: 1 | 2 | 3;
  backgroundColor: string;
}

export interface HeaderFooterImageItem {
  id: string;
  dataUrl: string;
  widthMm: number;
  heightMm: number;
  align: 'right' | 'center' | 'left';
  positioning: 'inline' | 'anchor-page' | 'anchor-margin';
  offsetXMm?: number;
  offsetYMm?: number;
  behindDoc?: boolean;
}

export interface HeaderFooterSlotContent {
  rightText: string;
  centerText: string;
  leftText: string;
  logoDataUrl?: string;
  logoPosition?: 'right' | 'center' | 'left';
  logoHeightMm?: number;
  images?: HeaderFooterImageItem[];
  showDivider: boolean;
  dividerColor: string;
  fontFamily: string;
  fontSize: number; // pt
  color: string;
  direction: TextDirection;
  showPageNumber: boolean;
  pageNumberPosition: 'right' | 'center' | 'left';
  showTotalPages: boolean;
  showJalaliDate: boolean;
  jalaliDateValue?: string; // e.g. 1405/10/08 or empty for dynamic today
  jalaliDatePosition: 'right' | 'center' | 'left';
}

export interface HeaderFooterConfig {
  enabled: boolean;
  differentFirstPage: boolean;
  differentOddEven: boolean;
  linkToPrevious: boolean;
  header: HeaderFooterSlotContent;
  footer: HeaderFooterSlotContent;
  firstPageHeader?: HeaderFooterSlotContent;
  firstPageFooter?: HeaderFooterSlotContent;
  evenPageHeader?: HeaderFooterSlotContent;
  evenPageFooter?: HeaderFooterSlotContent;
}

export interface CustomStyleDefinition {
  id: string;
  name: string;
  labelFa: string;
  baseTag: 'p' | 'h1' | 'h2' | 'h3' | 'blockquote';
  fontFamily: string;
  fontSize: number; // pt
  fontWeight: number;
  italic?: boolean;
  color: string;
  lineHeight: number;
  spaceBefore: number; // pt
  spaceAfter: number;  // pt
  textAlign?: 'right' | 'center' | 'left' | 'justify';
  isBuiltIn?: boolean;
}

export interface CommentItem {
  id: string;
  quote: string;
  text: string;
  author: string;
  createdAtIso: string;
  resolved: boolean;
}

export interface FootnoteItem {
  id: string;
  number: number;
  text: string;
}

export interface DocumentRecord {
  id: string;
  title: string;
  content: JSONContent;
  plainTextPreview: string;
  createdAtIso: string;
  updatedAtIso: string;
  documentDateIso?: string;
  documentDateJalali?: string;
  wordCount: number;
  charCount: number;
  pageCount: number;
  defaultDirection: TextDirection;
  defaultPersianFont: string;
  defaultEnglishFont: string;
  defaultFontSize: number; // pt
  digitMode: DigitMode;
  pageSetup: PageSetup;
  headerFooter: HeaderFooterConfig;
  customStyles: CustomStyleDefinition[];
  comments: CommentItem[];
  footnotes: FootnoteItem[];
  trackChangesEnabled?: boolean;
}

export interface CustomFontRecord {
  id: string;
  family: string;
  displayName: string;
  category: 'persian' | 'english' | 'custom';
  weight: number;
  style: 'normal' | 'italic';
  format: 'woff2' | 'woff' | 'truetype' | 'opentype';
  fileName: string;
  dataBase64: string;
  sizeBytes: number;
  addedAtIso: string;
}

export interface AppSettings {
  theme: 'light' | 'dark';
  defaultPersianFont: string;
  defaultEnglishFont: string;
  defaultFontSize: number;
  defaultDirection: TextDirection;
  defaultDigitMode: DigitMode;
  defaultPaperSize: PaperSize;
  defaultMargins: PageMargins;
  showRuler: boolean;
  showFormattingMarks: boolean;
  zoom: number;
  viewMode: ViewMode;
  pageDisplayMode: PageDisplayMode;
  timezone: string;
  lastExportFormat: ExportFormat;
  privacyNoticeDismissed: boolean;
  ribbonCollapsed: boolean;
  favoriteTools: string[];
}

export interface FontWeightFile {
  weight: number;
  label: string;
  woff2Path?: string;
  ttfPath?: string;
  style?: 'normal' | 'italic';
}

export interface FontCatalogItem {
  id: string;
  family: string;
  displayNameFa: string;
  displayNameEn: string;
  category: 'persian' | 'english' | 'classic-alias';
  license: string;
  isLocalBundled: boolean;
  isPdfEmbeddable: boolean;
  pdfTtfPath?: string;
  fallbackFamily?: string;
  aliasNote?: string;
  weights: FontWeightFile[];
  sampleText: string;
}

export interface BackupPayload {
  schemaVersion: 1;
  appName: 'ورد آنلاین';
  exportedAtIso: string;
  exportedAtJalali: string;
  settings: AppSettings;
  documents: DocumentRecord[];
  customFonts: CustomFontRecord[];
}

export interface ExportCompatibilityReport {
  usedFonts: Array<{
    family: string;
    status: 'bundled' | 'custom-uploaded' | 'system-or-alias';
    embeddedInOutput: boolean;
    note: string;
  }>;
  warnings: string[];
  preservedFeatures: string[];
}

export interface ImportReport {
  fileName: string;
  format: string;
  importedTitle: string;
  paragraphCount: number;
  tableCount: number;
  imageCount: number;
  detectedFonts: string[];
  preserved: string[];
  warnings: string[];
  hasHeaderFooter: boolean;
}

export const PAPER_DIMENSIONS_MM: Record<PaperSize, { width: number; height: number; label: string }> = {
  A4: { width: 210, height: 297, label: 'A4 (210 × 297 mm)' },
  A3: { width: 297, height: 420, label: 'A3 (297 × 420 mm)' },
  A5: { width: 148, height: 210, label: 'A5 (148 × 210 mm)' },
  Letter: { width: 215.9, height: 279.4, label: 'Letter (216 × 279 mm)' },
  Legal: { width: 215.9, height: 355.6, label: 'Legal (216 × 356 mm)' },
};

export const MARGIN_PRESETS: Array<{ id: string; label: string; margins: PageMargins }> = [
  { id: 'normal', label: 'معمولی اداری (۲.۵۴ سانتی‌متر)', margins: { top: 25.4, bottom: 25.4, right: 25.4, left: 25.4 } },
  { id: 'iranian-official', label: 'نامه اداری ایران (۲.۵ / ۲ / ۳ / ۲)', margins: { top: 25, bottom: 20, right: 30, left: 20 } },
  { id: 'narrow', label: 'باریک (۱.۲۷ سانتی‌متر)', margins: { top: 12.7, bottom: 12.7, right: 12.7, left: 12.7 } },
  { id: 'moderate', label: 'متوسط (۲.۵۴ بالا/پایین، ۱.۹۱ چپ/راست)', margins: { top: 25.4, bottom: 25.4, right: 19.1, left: 19.1 } },
  { id: 'wide', label: 'عریض (۲.۵۴ بالا/پایین، ۵.۰۸ چپ/راست)', margins: { top: 25.4, bottom: 25.4, right: 50.8, left: 50.8 } },
];

export const DEFAULT_HEADER_SLOT: HeaderFooterSlotContent = {
  rightText: '',
  centerText: '',
  leftText: '',
  showDivider: false,
  dividerColor: '#cbd5e1',
  fontFamily: 'Vazirmatn',
  fontSize: 9,
  color: '#475569',
  direction: 'rtl',
  showPageNumber: false,
  pageNumberPosition: 'left',
  showTotalPages: false,
  showJalaliDate: false,
  jalaliDateValue: '',
  jalaliDatePosition: 'left',
};

export const DEFAULT_FOOTER_SLOT: HeaderFooterSlotContent = {
  rightText: '',
  centerText: '',
  leftText: '',
  showDivider: false,
  dividerColor: '#cbd5e1',
  fontFamily: 'Vazirmatn',
  fontSize: 9,
  color: '#475569',
  direction: 'rtl',
  showPageNumber: false,
  pageNumberPosition: 'center',
  showTotalPages: true,
  showJalaliDate: false,
  jalaliDateValue: '',
  jalaliDatePosition: 'right',
};

export const DEFAULT_PAGE_SETUP: PageSetup = {
  paperSize: 'A4',
  orientation: 'portrait',
  margins: { top: 25.4, bottom: 25.4, right: 25.4, left: 25.4 },
  headerDistance: 12.5,
  footerDistance: 12.5,
  columns: 1,
  backgroundColor: '#ffffff',
};

export const DEFAULT_HEADER_FOOTER: HeaderFooterConfig = {
  enabled: false,
  differentFirstPage: false,
  differentOddEven: false,
  linkToPrevious: true,
  header: { ...DEFAULT_HEADER_SLOT },
  footer: { ...DEFAULT_FOOTER_SLOT },
};

export const BUILT_IN_STYLES: CustomStyleDefinition[] = [
  {
    id: 'normal',
    name: 'Normal',
    labelFa: 'عادی',
    baseTag: 'p',
    fontFamily: 'Vazirmatn',
    fontSize: 12,
    fontWeight: 400,
    color: '#111827',
    lineHeight: 1.8,
    spaceBefore: 0,
    spaceAfter: 6,
    isBuiltIn: true,
  },
  {
    id: 'title',
    name: 'Title',
    labelFa: 'عنوان سند',
    baseTag: 'h1',
    fontFamily: 'Vazirmatn',
    fontSize: 24,
    fontWeight: 700,
    color: '#1e3a8a',
    lineHeight: 1.4,
    spaceBefore: 6,
    spaceAfter: 12,
    textAlign: 'center',
    isBuiltIn: true,
  },
  {
    id: 'subtitle',
    name: 'Subtitle',
    labelFa: 'زیرعنوان',
    baseTag: 'h2',
    fontFamily: 'Vazirmatn',
    fontSize: 15,
    fontWeight: 500,
    color: '#4b5563',
    lineHeight: 1.5,
    spaceBefore: 0,
    spaceAfter: 10,
    textAlign: 'center',
    isBuiltIn: true,
  },
  {
    id: 'heading1',
    name: 'Heading 1',
    labelFa: 'تیتر ۱',
    baseTag: 'h1',
    fontFamily: 'Vazirmatn',
    fontSize: 18,
    fontWeight: 700,
    color: '#2B579A',
    lineHeight: 1.5,
    spaceBefore: 12,
    spaceAfter: 6,
    isBuiltIn: true,
  },
  {
    id: 'heading2',
    name: 'Heading 2',
    labelFa: 'تیتر ۲',
    baseTag: 'h2',
    fontFamily: 'Vazirmatn',
    fontSize: 15,
    fontWeight: 700,
    color: '#2B579A',
    lineHeight: 1.5,
    spaceBefore: 10,
    spaceAfter: 4,
    isBuiltIn: true,
  },
  {
    id: 'heading3',
    name: 'Heading 3',
    labelFa: 'تیتر ۳',
    baseTag: 'h3',
    fontFamily: 'Vazirmatn',
    fontSize: 13,
    fontWeight: 600,
    color: '#1f4e79',
    lineHeight: 1.5,
    spaceBefore: 8,
    spaceAfter: 4,
    isBuiltIn: true,
  },
  {
    id: 'quote',
    name: 'Quote',
    labelFa: 'نقل‌قول',
    baseTag: 'blockquote',
    fontFamily: 'Vazirmatn',
    fontSize: 11.5,
    fontWeight: 400,
    italic: true,
    color: '#374151',
    lineHeight: 1.8,
    spaceBefore: 8,
    spaceAfter: 8,
    isBuiltIn: true,
  },
  {
    id: 'caption',
    name: 'Caption',
    labelFa: 'زیرنویس',
    baseTag: 'p',
    fontFamily: 'Vazirmatn',
    fontSize: 9.5,
    fontWeight: 500,
    color: '#4b5563',
    lineHeight: 1.5,
    spaceBefore: 4,
    spaceAfter: 8,
    textAlign: 'center',
    isBuiltIn: true,
  },
];

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'light',
  defaultPersianFont: 'Vazirmatn',
  defaultEnglishFont: 'Calibri',
  defaultFontSize: 12,
  defaultDirection: 'rtl',
  defaultDigitMode: 'persian',
  defaultPaperSize: 'A4',
  defaultMargins: { ...DEFAULT_PAGE_SETUP.margins },
  showRuler: true,
  showFormattingMarks: false,
  zoom: 100,
  viewMode: 'print',
  pageDisplayMode: 'single',
  timezone: 'Asia/Tehran',
  lastExportFormat: 'docx',
  privacyNoticeDismissed: false,
  ribbonCollapsed: false,
  favoriteTools: ['save', 'undo', 'redo', 'print', 'export'],
};
