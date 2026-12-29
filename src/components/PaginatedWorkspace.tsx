'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { EditorContent, type Editor } from '@tiptap/react';
import {
  PAPER_DIMENSIONS_MM,
  type DocumentRecord,
  type HeaderFooterSlotContent,
  type PageDisplayMode,
  type ViewMode,
} from '@/types/document';
import { buildCssFontStack, ensureFontLoaded } from '@/lib/fonts';
import { applyDigitMode } from '@/lib/persian';
import { formatJalaliSlash, getTodayJalali } from '@/lib/jalali';

const MM_TO_PX = 96 / 25.4; // Exact CSS 96dpi conversion (~3.7795 px/mm)
const PAGE_GAP_PX = 20;

export interface PaginatedWorkspaceProps {
  editor: Editor | null;
  doc: DocumentRecord;
  zoom: number;
  viewMode: ViewMode;
  pageDisplayMode: PageDisplayMode;
  showRuler: boolean;
  showFormattingMarks: boolean;
  timeZone: string;
  onPageCountChange: (count: number) => void;
  onOpenHeaderFooterModal: (tab: 'header' | 'footer') => void;
  onEditFootnote?: (id: string, text: string) => void;
  onDeleteFootnote?: (id: string) => void;
  containerRef?: React.RefObject<HTMLDivElement | null>;
}

function resolveSlotForPage(
  doc: DocumentRecord,
  kind: 'header' | 'footer',
  pageIndex: number // 0-based
): HeaderFooterSlotContent {
  const hf = doc.headerFooter;
  if (pageIndex === 0 && hf.differentFirstPage) {
    if (kind === 'header' && hf.firstPageHeader) return hf.firstPageHeader;
    if (kind === 'footer' && hf.firstPageFooter) return hf.firstPageFooter;
  }
  const pageNum = pageIndex + 1;
  if (hf.differentOddEven && pageNum % 2 === 0) {
    if (kind === 'header' && hf.evenPageHeader) return hf.evenPageHeader;
    if (kind === 'footer' && hf.evenPageFooter) return hf.evenPageFooter;
  }
  return kind === 'header' ? hf.header : hf.footer;
}

function renderSlotSegments(
  slot: HeaderFooterSlotContent,
  pageNumber: number,
  totalPages: number,
  doc: DocumentRecord,
  timeZone: string
): { right: string[]; center: string[]; left: string[] } {
  const right: string[] = [];
  const center: string[] = [];
  const left: string[] = [];

  if (slot.rightText.trim()) right.push(slot.rightText.trim());
  if (slot.centerText.trim()) center.push(slot.centerText.trim());
  if (slot.leftText.trim()) left.push(slot.leftText.trim());

  if (slot.showJalaliDate) {
    const dateVal =
      slot.jalaliDateValue?.trim() ||
      formatJalaliSlash(getTodayJalali(timeZone), doc.digitMode !== 'english');
    const formatted = applyDigitMode(dateVal, doc.digitMode);
    if (slot.jalaliDatePosition === 'right') right.push(formatted);
    else if (slot.jalaliDatePosition === 'center') center.push(formatted);
    else left.push(formatted);
  }

  if (slot.showPageNumber) {
    const pStr = applyDigitMode(String(pageNumber), doc.digitMode);
    const tStr = applyDigitMode(String(totalPages), doc.digitMode);
    const label = slot.showTotalPages
      ? `صفحه ${pStr} از ${tStr}`
      : `صفحه ${pStr}`;
    if (slot.pageNumberPosition === 'right') right.push(label);
    else if (slot.pageNumberPosition === 'center') center.push(label);
    else left.push(label);
  }

  return { right, center, left };
}

export default function PaginatedWorkspace({
  editor,
  doc,
  zoom,
  viewMode,
  pageDisplayMode,
  showRuler,
  showFormattingMarks,
  timeZone,
  onPageCountChange,
  onOpenHeaderFooterModal,
  onEditFootnote,
  onDeleteFootnote,
  containerRef,
}: PaginatedWorkspaceProps) {
  const contentMeasureRef = useRef<HTMLDivElement>(null);
  const [pageCount, setPageCount] = useState<number>(Math.max(1, doc.pageCount || 1));

  // Ensure document fonts are loaded
  useEffect(() => {
    ensureFontLoaded(doc.defaultPersianFont);
    ensureFontLoaded(doc.defaultEnglishFont);
    ensureFontLoaded(doc.headerFooter.header.fontFamily);
    ensureFontLoaded(doc.headerFooter.footer.fontFamily);
  }, [
    doc.defaultPersianFont,
    doc.defaultEnglishFont,
    doc.headerFooter.header.fontFamily,
    doc.headerFooter.footer.fontFamily,
  ]);

  const dims = useMemo(() => {
    const base = PAPER_DIMENSIONS_MM[doc.pageSetup.paperSize] ?? PAPER_DIMENSIONS_MM.A4;
    const widthMm = doc.pageSetup.orientation === 'portrait' ? base.width : base.height;
    const heightMm = doc.pageSetup.orientation === 'portrait' ? base.height : base.width;
    const widthPx = Math.round(widthMm * MM_TO_PX);
    const heightPx = Math.round(heightMm * MM_TO_PX);
    const marginTopPx = Math.round(doc.pageSetup.margins.top * MM_TO_PX);
    const marginBottomPx = Math.round(doc.pageSetup.margins.bottom * MM_TO_PX);
    const marginRightPx = Math.round(doc.pageSetup.margins.right * MM_TO_PX);
    const marginLeftPx = Math.round(doc.pageSetup.margins.left * MM_TO_PX);
    const headerDistPx = Math.round(doc.pageSetup.headerDistance * MM_TO_PX);
    const footerDistPx = Math.round(doc.pageSetup.footerDistance * MM_TO_PX);
    const printableHeightPx = Math.max(200, heightPx - marginTopPx - marginBottomPx);

    return {
      widthMm,
      heightMm,
      widthPx,
      heightPx,
      marginTopPx,
      marginBottomPx,
      marginRightPx,
      marginLeftPx,
      headerDistPx,
      footerDistPx,
      printableHeightPx,
    };
  }, [doc.pageSetup]);

  // Recalculate page count whenever editor content or page setup changes
  useEffect(() => {
    const el = contentMeasureRef.current;
    if (!el || viewMode === 'web') return;

    const recalc = () => {
      const contentHeight = el.scrollHeight;
      const breakNodes = el.querySelectorAll('[data-page-break="true"]').length;
      const heightBased = Math.max(1, Math.ceil(contentHeight / dims.printableHeightPx));
      const computed = Math.max(1, heightBased, breakNodes + 1);
      setPageCount((prev) => {
        if (prev !== computed) {
          onPageCountChange(computed);
        }
        return computed;
      });
    };

    const raf = requestAnimationFrame(recalc);
    const observer = new ResizeObserver(() => requestAnimationFrame(recalc));
    observer.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [dims.printableHeightPx, doc.content, viewMode, onPageCountChange]);

  const scale = zoom / 100;
  const fontStack = buildCssFontStack(
    doc.defaultPersianFont,
    doc.defaultPersianFont,
    doc.defaultEnglishFont
  );

  // Horizontal Ruler ticks in cm
  const cmTotalWidth = Math.floor(dims.widthMm / 10);
  const cmTotalHeight = Math.floor(dims.heightMm / 10);

  if (viewMode === 'web') {
    return (
      <div
        ref={containerRef}
        className="flex-1 overflow-auto bg-white dark:bg-slate-900 p-4 sm:p-8"
      >
        <div
          className={`mx-auto max-w-4xl word-editor-surface ${showFormattingMarks ? 'show-formatting-marks' : ''}`}
          dir={doc.defaultDirection}
          style={{
            fontFamily: fontStack,
            fontSize: `${doc.defaultFontSize}pt`,
            backgroundColor: doc.pageSetup.backgroundColor,
          }}
        >
          <EditorContent editor={editor} />
        </div>
      </div>
    );
  }

  const totalStackHeight = pageCount * dims.heightPx + (pageCount - 1) * PAGE_GAP_PX;

  return (
    <div
      ref={containerRef}
      className="relative flex-1 overflow-auto bg-[#E6E6E6] dark:bg-[#1E1E1E] select-text"
    >
      {/* Top Horizontal Ruler (Desktop / Tablet when enabled) */}
      {showRuler && (
        <div className="sticky top-0 z-10 hidden sm:flex justify-center bg-[#F0F0F0] dark:bg-[#2A2A2A] border-b border-[#D2D2D2] dark:border-slate-700 py-1">
          <div
            className="relative h-5 select-none overflow-hidden border border-[#C5C5C5] dark:border-slate-600 bg-white dark:bg-slate-800"
            style={{ width: `${Math.round(dims.widthPx * scale)}px` }}
            dir="ltr"
          >
            {/* Left Margin Shading */}
            <div
              className="absolute inset-y-0 left-0 bg-[#D4D4D4] dark:bg-slate-700"
              style={{ width: `${Math.round(dims.marginLeftPx * scale)}px` }}
            />
            {/* Right Margin Shading */}
            <div
              className="absolute inset-y-0 right-0 bg-[#D4D4D4] dark:bg-slate-700"
              style={{ width: `${Math.round(dims.marginRightPx * scale)}px` }}
            />
            {/* Indent markers (Word classic style) */}
            <div
              className="absolute top-0 h-2 w-2 -translate-x-1/2 border border-slate-500 bg-white"
              style={{ left: `${Math.round(dims.marginLeftPx * scale)}px` }}
              title="حاشیه چپ"
            />
            <div
              className="absolute bottom-0 h-2 w-2 translate-x-1/2 border border-slate-500 bg-white"
              style={{ right: `${Math.round(dims.marginRightPx * scale)}px` }}
              title="حاشیه راست"
            />
            {/* CM ticks */}
            {Array.from({ length: cmTotalWidth + 1 }, (_, cm) => {
              const leftPx = cm * 10 * MM_TO_PX * scale;
              return (
                <React.Fragment key={cm}>
                  <div
                    className="absolute bottom-0 w-px bg-slate-400 dark:bg-slate-500"
                    style={{ left: `${leftPx}px`, height: cm % 1 === 0 ? '8px' : '4px' }}
                  />
                  {cm > 0 && cm < cmTotalWidth && (
                    <span
                      className="absolute top-0.5 -translate-x-1/2 text-[9px] leading-none text-slate-600 dark:text-slate-300 font-sans"
                      style={{ left: `${leftPx}px` }}
                    >
                      {cm}
                    </span>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Canvas Area with optional Vertical Ruler */}
      <div className="relative flex justify-center px-3 sm:px-8 py-5 min-h-full">
        {/* Vertical Ruler (Desktop) */}
        {showRuler && (
          <div
            className="hidden lg:block sticky right-2 top-8 mr-0 ml-3 self-start select-none border border-[#C5C5C5] dark:border-slate-600 bg-white dark:bg-slate-800 overflow-hidden shrink-0"
            style={{
              width: '20px',
              height: `${Math.round(dims.heightPx * scale)}px`,
            }}
          >
            <div
              className="absolute inset-x-0 top-0 bg-[#D4D4D4] dark:bg-slate-700"
              style={{ height: `${Math.round(dims.marginTopPx * scale)}px` }}
            />
            <div
              className="absolute inset-x-0 bottom-0 bg-[#D4D4D4] dark:bg-slate-700"
              style={{ height: `${Math.round(dims.marginBottomPx * scale)}px` }}
            />
            {Array.from({ length: cmTotalHeight + 1 }, (_, cm) => {
              const topPx = cm * 10 * MM_TO_PX * scale;
              return (
                <React.Fragment key={cm}>
                  <div
                    className="absolute left-0 h-px w-2 bg-slate-400"
                    style={{ top: `${topPx}px` }}
                  />
                  {cm > 0 && cm < cmTotalHeight && cm % 2 === 0 && (
                    <span
                      className="absolute right-0.5 -translate-y-1/2 text-[8px] leading-none text-slate-600 dark:text-slate-300 font-sans"
                      style={{ top: `${topPx}px` }}
                    >
                      {cm}
                    </span>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        )}

        {/* Scaled Paper Stack Wrapper */}
        <div
          className="relative transition-transform duration-100"
          style={{
            width: `${Math.round(dims.widthPx * scale)}px`,
            height: `${Math.round(totalStackHeight * scale)}px`,
          }}
        >
          <div
            className="origin-top-right relative"
            style={{
              width: `${dims.widthPx}px`,
              minHeight: `${totalStackHeight}px`,
              transform: `scale(${scale})`,
              transformOrigin: 'top right',
            }}
            data-word-pages-root="true"
          >
            {/* Background Physical Paper Sheets with Headers & Footers */}
            <div className="pointer-events-none absolute inset-0 z-0 flex flex-col" style={{ gap: `${PAGE_GAP_PX}px` }}>
              {Array.from({ length: pageCount }, (_, pageIdx) => {
                const headerSlot = resolveSlotForPage(doc, 'header', pageIdx);
                const footerSlot = resolveSlotForPage(doc, 'footer', pageIdx);
                const headerSegs = renderSlotSegments(headerSlot, pageIdx + 1, pageCount, doc, timeZone);
                const footerSegs = renderSlotSegments(footerSlot, pageIdx + 1, pageCount, doc, timeZone);

                const headerImages = headerSlot.images ?? [];
                const footerImages = footerSlot.images ?? [];

                // Page-anchored / full-page letterhead graphics (including behindDoc watermarks/letterheads)
                const pageAnchoredHeaderImgs = headerImages.filter(
                  (img) => img.positioning === 'anchor-page' || img.behindDoc
                );
                const inlineHeaderImgs = headerImages.filter(
                  (img) => img.positioning !== 'anchor-page' && !img.behindDoc
                );
                const pageAnchoredFooterImgs = footerImages.filter(
                  (img) => img.positioning === 'anchor-page' || img.behindDoc
                );
                const inlineFooterImgs = footerImages.filter(
                  (img) => img.positioning !== 'anchor-page' && !img.behindDoc
                );

                return (
                  <div
                    key={pageIdx}
                    data-word-page-sheet={pageIdx + 1}
                    className="relative overflow-hidden shadow-[0_1px_5px_rgba(0,0,0,0.22)] border border-[#CFCFCF] dark:border-slate-700"
                    style={{
                      width: `${dims.widthPx}px`,
                      height: `${dims.heightPx}px`,
                      backgroundColor: doc.pageSetup.backgroundColor || '#ffffff',
                    }}
                  >
                    {/* Exact Page-Anchored Header Images / Full-Page Letterheads */}
                    {doc.headerFooter.enabled &&
                      pageAnchoredHeaderImgs.map((img) => {
                        const wPx = Math.round(img.widthMm * MM_TO_PX);
                        const hPx = Math.round(img.heightMm * MM_TO_PX);
                        const leftPx =
                          typeof img.offsetXMm === 'number'
                            ? Math.round(img.offsetXMm * MM_TO_PX)
                            : img.align === 'center'
                              ? Math.round((dims.widthPx - wPx) / 2)
                              : img.align === 'right'
                                ? Math.max(0, dims.widthPx - wPx)
                                : 0;
                        const topPx =
                          typeof img.offsetYMm === 'number'
                            ? Math.round(img.offsetYMm * MM_TO_PX)
                            : 0;
                        return (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            key={img.id}
                            src={img.dataUrl}
                            alt="تصویر سربرگ"
                            className="pointer-events-none absolute select-none"
                            style={{
                              left: `${leftPx}px`,
                              top: `${topPx}px`,
                              width: `${wPx}px`,
                              height: `${hPx}px`,
                              objectFit: 'fill',
                              zIndex: img.behindDoc ? 0 : 1,
                            }}
                          />
                        );
                      })}

                    {/* Exact Page-Anchored Footer Images */}
                    {doc.headerFooter.enabled &&
                      pageAnchoredFooterImgs.map((img) => {
                        const wPx = Math.round(img.widthMm * MM_TO_PX);
                        const hPx = Math.round(img.heightMm * MM_TO_PX);
                        const leftPx =
                          typeof img.offsetXMm === 'number'
                            ? Math.round(img.offsetXMm * MM_TO_PX)
                            : img.align === 'center'
                              ? Math.round((dims.widthPx - wPx) / 2)
                              : img.align === 'right'
                                ? Math.max(0, dims.widthPx - wPx)
                                : 0;
                        const hasTopOffset = typeof img.offsetYMm === 'number' && img.offsetYMm > 20;
                        return (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            key={img.id}
                            src={img.dataUrl}
                            alt="تصویر پابرگ"
                            className="pointer-events-none absolute select-none"
                            style={{
                              left: `${leftPx}px`,
                              ...(hasTopOffset
                                ? { top: `${Math.round((img.offsetYMm ?? 0) * MM_TO_PX)}px` }
                                : { bottom: `${Math.max(0, Math.round((img.offsetYMm ?? 0) * MM_TO_PX))}px` }),
                              width: `${wPx}px`,
                              height: `${hPx}px`,
                              objectFit: 'fill',
                              zIndex: img.behindDoc ? 0 : 1,
                            }}
                          />
                        );
                      })}

                    {/* Subtle Margin Crop Marks (classic Word look) */}
                    <div
                      className="pointer-events-none absolute border-t border-r border-slate-300/70 w-3 h-3"
                      style={{ top: `${dims.marginTopPx}px`, right: `${dims.marginRightPx}px` }}
                    />
                    <div
                      className="pointer-events-none absolute border-t border-l border-slate-300/70 w-3 h-3"
                      style={{ top: `${dims.marginTopPx}px`, left: `${dims.marginLeftPx}px` }}
                    />
                    <div
                      className="pointer-events-none absolute border-b border-r border-slate-300/70 w-3 h-3"
                      style={{ bottom: `${dims.marginBottomPx}px`, right: `${dims.marginRightPx}px` }}
                    />
                    <div
                      className="pointer-events-none absolute border-b border-l border-slate-300/70 w-3 h-3"
                      style={{ bottom: `${dims.marginBottomPx}px`, left: `${dims.marginLeftPx}px` }}
                    />

                    {/* Interactive Header Region */}
                    <div
                      onDoubleClick={() => onOpenHeaderFooterModal('header')}
                      onClick={() => doc.headerFooter.enabled && onOpenHeaderFooterModal('header')}
                      title="برای ویرایش سربرگ دوبار کلیک کنید"
                      className="pointer-events-auto absolute inset-x-0 group cursor-pointer transition-colors hover:bg-blue-50/40"
                      style={{
                        top: `${dims.headerDistPx}px`,
                        paddingRight: `${dims.marginRightPx}px`,
                        paddingLeft: `${dims.marginLeftPx}px`,
                        minHeight: '28px',
                        fontFamily: buildCssFontStack(headerSlot.fontFamily),
                        fontSize: `${headerSlot.fontSize}pt`,
                        color: headerSlot.color,
                      }}
                      dir={headerSlot.direction}
                    >
                      {doc.headerFooter.enabled ? (
                        <div
                          className="pb-1.5 space-y-1"
                          style={{
                            borderBottom: headerSlot.showDivider
                              ? `1px solid ${headerSlot.dividerColor || '#cbd5e1'}`
                              : 'none',
                          }}
                        >
                          {inlineHeaderImgs.length > 0 && (
                            <div className="space-y-1">
                              {inlineHeaderImgs.map((img) => {
                                const wPx = Math.round(img.widthMm * MM_TO_PX);
                                const hPx = Math.round(img.heightMm * MM_TO_PX);
                                return (
                                  <div
                                    key={img.id}
                                    className="flex w-full"
                                    style={{
                                      justifyContent:
                                        img.align === 'right'
                                          ? 'flex-start'
                                          : img.align === 'left'
                                            ? 'flex-end'
                                            : 'center',
                                    }}
                                  >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={img.dataUrl}
                                      alt="تصویر سربرگ"
                                      style={{
                                        width: `${wPx}px`,
                                        height: `${hPx}px`,
                                        maxWidth: '100%',
                                        objectFit: 'contain',
                                      }}
                                    />
                                  </div>
                                );
                              })}
                            </div>
                          )}
                          {(headerSegs.right.length > 0 ||
                            headerSegs.center.length > 0 ||
                            headerSegs.left.length > 0 ||
                            headerSlot.logoDataUrl) && (
                            <div className="grid grid-cols-3 items-center gap-2">
                              <div className="flex items-center gap-2 justify-start text-right">
                                {headerSlot.logoDataUrl && headerSlot.logoPosition === 'right' && (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={headerSlot.logoDataUrl}
                                    alt="لوگو"
                                    style={{ height: `${(headerSlot.logoHeightMm || 9) * MM_TO_PX}px` }}
                                    className="w-auto object-contain"
                                  />
                                )}
                                <span>{headerSegs.right.join(' • ')}</span>
                              </div>
                              <div className="flex items-center gap-2 justify-center text-center">
                                {headerSlot.logoDataUrl && headerSlot.logoPosition === 'center' && (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={headerSlot.logoDataUrl}
                                    alt="لوگو"
                                    style={{ height: `${(headerSlot.logoHeightMm || 9) * MM_TO_PX}px` }}
                                    className="w-auto object-contain"
                                  />
                                )}
                                <span>{headerSegs.center.join(' • ')}</span>
                              </div>
                              <div className="flex items-center gap-2 justify-end text-left">
                                <span>{headerSegs.left.join(' • ')}</span>
                                {headerSlot.logoDataUrl && headerSlot.logoPosition === 'left' && (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={headerSlot.logoDataUrl}
                                    alt="لوگو"
                                    style={{ height: `${(headerSlot.logoHeightMm || 9) * MM_TO_PX}px` }}
                                    className="w-auto object-contain"
                                  />
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="opacity-0 group-hover:opacity-100 text-[10px] text-slate-400 text-center border border-dashed border-slate-300 rounded py-0.5">
                          برای افزودن سربرگ دوبار کلیک کنید
                        </div>
                      )}
                    </div>

                    {/* Interactive Footer Region */}
                    <div
                      onDoubleClick={() => onOpenHeaderFooterModal('footer')}
                      onClick={() => doc.headerFooter.enabled && onOpenHeaderFooterModal('footer')}
                      title="برای ویرایش پابرگ دوبار کلیک کنید"
                      className="pointer-events-auto absolute inset-x-0 group cursor-pointer transition-colors hover:bg-blue-50/40"
                      style={{
                        bottom: `${dims.footerDistPx}px`,
                        paddingRight: `${dims.marginRightPx}px`,
                        paddingLeft: `${dims.marginLeftPx}px`,
                        minHeight: '26px',
                        fontFamily: buildCssFontStack(footerSlot.fontFamily),
                        fontSize: `${footerSlot.fontSize}pt`,
                        color: footerSlot.color,
                      }}
                      dir={footerSlot.direction}
                    >
                      {doc.headerFooter.enabled ? (
                        <div
                          className="pt-1.5 space-y-1"
                          style={{
                            borderTop: footerSlot.showDivider
                              ? `1px solid ${footerSlot.dividerColor || '#cbd5e1'}`
                              : 'none',
                          }}
                        >
                          {inlineFooterImgs.length > 0 && (
                            <div className="space-y-1">
                              {inlineFooterImgs.map((img) => {
                                const wPx = Math.round(img.widthMm * MM_TO_PX);
                                const hPx = Math.round(img.heightMm * MM_TO_PX);
                                return (
                                  <div
                                    key={img.id}
                                    className="flex w-full"
                                    style={{
                                      justifyContent:
                                        img.align === 'right'
                                          ? 'flex-start'
                                          : img.align === 'left'
                                            ? 'flex-end'
                                            : 'center',
                                    }}
                                  >
                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                    <img
                                      src={img.dataUrl}
                                      alt="تصویر پابرگ"
                                      style={{
                                        width: `${wPx}px`,
                                        height: `${hPx}px`,
                                        maxWidth: '100%',
                                        objectFit: 'contain',
                                      }}
                                    />
                                  </div>
                                );
                              })}
                            </div>
                          )}
                          {(footerSegs.right.length > 0 ||
                            footerSegs.center.length > 0 ||
                            footerSegs.left.length > 0 ||
                            footerSlot.logoDataUrl) && (
                            <div className="grid grid-cols-3 items-center gap-2">
                              <div className="flex items-center gap-2 justify-start text-right">
                                {footerSlot.logoDataUrl && footerSlot.logoPosition === 'right' && (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={footerSlot.logoDataUrl}
                                    alt="لوگو"
                                    style={{ height: `${(footerSlot.logoHeightMm || 8) * MM_TO_PX}px` }}
                                    className="w-auto object-contain"
                                  />
                                )}
                                <span>{footerSegs.right.join(' • ')}</span>
                              </div>
                              <div className="flex items-center gap-2 justify-center text-center">
                                {footerSlot.logoDataUrl && footerSlot.logoPosition === 'center' && (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={footerSlot.logoDataUrl}
                                    alt="لوگو"
                                    style={{ height: `${(footerSlot.logoHeightMm || 8) * MM_TO_PX}px` }}
                                    className="w-auto object-contain"
                                  />
                                )}
                                <span>{footerSegs.center.join(' • ')}</span>
                              </div>
                              <div className="flex items-center gap-2 justify-end text-left">
                                <span>{footerSegs.left.join(' • ')}</span>
                                {footerSlot.logoDataUrl && footerSlot.logoPosition === 'left' && (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={footerSlot.logoDataUrl}
                                    alt="لوگو"
                                    style={{ height: `${(footerSlot.logoHeightMm || 8) * MM_TO_PX}px` }}
                                    className="w-auto object-contain"
                                  />
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="opacity-0 group-hover:opacity-100 text-[10px] text-slate-400 text-center border border-dashed border-slate-300 rounded py-0.5">
                          برای افزودن پابرگ یا شماره صفحه دوبار کلیک کنید
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Foreground Editable Content Layer positioned cleanly inside page margins */}
            <div
              className="relative z-10"
              style={{
                paddingTop: `${dims.marginTopPx}px`,
                paddingBottom: `${dims.marginBottomPx}px`,
                paddingRight: `${dims.marginRightPx}px`,
                paddingLeft: `${dims.marginLeftPx}px`,
                minHeight: `${dims.heightPx}px`,
              }}
            >
              <div
                ref={contentMeasureRef}
                className={`word-editor-surface text-slate-900 ${
                  showFormattingMarks ? 'show-formatting-marks' : ''
                }`}
                dir={doc.defaultDirection}
                style={{
                  fontFamily: fontStack,
                  fontSize: `${doc.defaultFontSize}pt`,
                  columnCount: doc.pageSetup.columns > 1 ? doc.pageSetup.columns : undefined,
                  columnGap: doc.pageSetup.columns > 1 ? '24px' : undefined,
                  minHeight: `${dims.printableHeightPx - 20}px`,
                }}
              >
                <EditorContent editor={editor} />

                {/* Document Footnotes Section (if any footnotes exist) */}
                {doc.footnotes.length > 0 && (
                  <div
                    className="mt-10 border-t border-slate-400 pt-2 text-[9.5pt] text-slate-700"
                    dir="rtl"
                  >
                    <div className="mb-1 text-[8.5pt] font-semibold text-slate-500">پاورقی‌ها:</div>
                    {doc.footnotes.map((fn) => (
                      <div key={fn.id} className="flex items-start gap-1.5 py-0.5 group">
                        <span className="font-semibold text-[#2B579A]">
                          [{applyDigitMode(String(fn.number), doc.digitMode)}]
                        </span>
                        <input
                          type="text"
                          value={fn.text}
                          onChange={(e) => onEditFootnote?.(fn.id, e.target.value)}
                          className="flex-1 bg-transparent border-b border-transparent focus:border-slate-300 focus:outline-none text-[9.5pt]"
                          placeholder="متن پاورقی..."
                        />
                        {onDeleteFootnote && (
                          <button
                            type="button"
                            onClick={() => onDeleteFootnote(fn.id)}
                            className="opacity-0 group-hover:opacity-100 text-xs text-red-500 px-1"
                            title="حذف پاورقی"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Multi-page indicator pill when pageDisplayMode === 'multi' */}
            {pageDisplayMode === 'multi' && pageCount > 1 && (
              <div className="pointer-events-none absolute -top-6 left-0 rounded bg-[#2B579A]/90 px-2 py-0.5 text-[10px] text-white">
                نمای چندصفحه‌ای ({applyDigitMode(String(pageCount), doc.digitMode)} صفحه)
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
