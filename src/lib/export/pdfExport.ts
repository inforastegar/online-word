import type { JSONContent } from '@tiptap/react';
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import bidiFactory from 'bidi-js';
import {
  PAPER_DIMENSIONS_MM,
  type CustomFontRecord,
  type DocumentRecord,
  type HeaderFooterSlotContent,
} from '@/types/document';
import { getPdfTtfPathForFont } from '@/lib/fonts';
import { applyDigitMode, containsPersianOrArabic, normalizePersianCharacters } from '@/lib/persian';
import { formatJalaliSlash, getTodayJalali } from '@/lib/jalali';

const bidi = bidiFactory();
const MM_TO_PT = 72 / 25.4;

function hexToPdfRgb(hex?: string | null) {
  if (!hex) return rgb(0.08, 0.1, 0.14);
  const clean = hex.replace('#', '').trim();
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return rgb(r, g, b);
    }
  }
  return rgb(0.08, 0.1, 0.14);
}

interface VisualRun {
  text: string;
  isRtl: boolean;
}

const PERSIAN_DIGIT_RE = /^[\u06F0-\u06F9]+$/;
const PERSIAN_CHAR_RE = /[\u0600-\u06FF]/;

/**
 * Splits a single wrapped line into visual Left-to-Right runs using UAX #9 (bidi-js).
 * Crucial detail discovered in fontkit testing:
 * - Pure Persian word runs are passed in logical order (fontkit runs OpenType init/medi/fina/liga & draws RTL).
 * - Pure Persian digit runs (e.g. ۱۴۰۵) are reversed once so fontkit's RTL reversal displays them in correct L-to-R digit order (۱۴۰۵)!
 * - Latin & ASCII digit runs stay logical L-to-R!
 */
function buildVisualRunsForLine(line: string, baseDir: 'rtl' | 'ltr'): VisualRun[] {
  if (!line) return [];
  const levels = bidi.getEmbeddingLevels(line, baseDir);
  const indices = bidi.getReorderedIndices(line, levels);

  // Mirror paired brackets on RTL levels
  const mirrorMap: Record<string, string> = {
    '(': ')',
    ')': '(',
    '[': ']',
    ']': '[',
    '{': '}',
    '}': '{',
    '«': '»',
    '»': '«',
  };

  // Group contiguous characters that share the same BiDi embedding level
  const runs: Array<{ chars: string[]; level: number }> = [];
  for (const idx of indices) {
    const lvl = levels.levels[idx];
    const ch = lvl % 2 === 1 && mirrorMap[line[idx]] ? mirrorMap[line[idx]] : line[idx];
    const last = runs[runs.length - 1];
    if (last && last.level === lvl) {
      last.chars.push(ch);
    } else {
      runs.push({ chars: [ch], level: lvl });
    }
  }

  const out: VisualRun[] = [];
  for (const run of runs) {
    const isOdd = run.level % 2 === 1;
    if (isOdd) {
      // indices gave visual left-to-right order (reversed from logical).
      // Reverse back to logical order so fontkit executes OpenType shaping correctly!
      const logicalText = run.chars.slice().reverse().join('');
      out.push({ text: logicalText, isRtl: true });
    } else {
      const ltrText = run.chars.join('');
      // Sub-split if LTR run contains Persian digits (U+06F0..U+06F9), because fontkit treats
      // Arabic-block codepoints as RTL and reverses them visually!
      const parts = ltrText.split(/([\u06F0-\u06F9]+)/g).filter(Boolean);
      for (const part of parts) {
        if (PERSIAN_DIGIT_RE.test(part)) {
          out.push({ text: part.split('').reverse().join(''), isRtl: false });
        } else {
          out.push({ text: part, isRtl: false });
        }
      }
    }
  }

  return out;
}

function measureVisualLine(runs: VisualRun[], font: PDFFont, fontSize: number): number {
  let w = 0;
  for (const r of runs) {
    try {
      w += font.widthOfTextAtSize(r.text, fontSize);
    } catch {
      w += r.text.length * fontSize * 0.5;
    }
  }
  return w;
}

function wrapTextToLines(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const words = text.split(/(\s+)/);
  const lines: string[] = [];
  let current = '';

  for (const token of words) {
    const candidate = current + token;
    let width = 0;
    try {
      width = font.widthOfTextAtSize(candidate.trim(), fontSize);
    } catch {
      width = candidate.length * fontSize * 0.52;
    }
    if (current.trim() && width > maxWidth) {
      lines.push(current.trim());
      current = token.trimStart();
    } else {
      current = candidate;
    }
  }
  if (current.trim()) lines.push(current.trim());
  return lines.length > 0 ? lines : [''];
}

function drawAlignedBidiLine(
  page: PDFPage,
  line: string,
  font: PDFFont,
  fontSize: number,
  xLeft: number,
  maxWidth: number,
  y: number,
  align: 'right' | 'center' | 'left' | 'justify',
  baseDir: 'rtl' | 'ltr',
  color: ReturnType<typeof rgb>
) {
  if (!line.trim()) return;
  const runs = buildVisualRunsForLine(line, baseDir);
  const totalWidth = measureVisualLine(runs, font, fontSize);

  let cursorX = xLeft;
  if (align === 'right' || (align === 'justify' && baseDir === 'rtl')) {
    cursorX = xLeft + Math.max(0, maxWidth - totalWidth);
  } else if (align === 'center') {
    cursorX = xLeft + Math.max(0, (maxWidth - totalWidth) / 2);
  }

  for (const run of runs) {
    if (!run.text) continue;
    try {
      page.drawText(run.text, {
        x: cursorX,
        y,
        size: fontSize,
        font,
        color,
      });
      cursorX += font.widthOfTextAtSize(run.text, fontSize);
    } catch {
      // Fallback: strip unsupported control glyphs safely
      const cleaned = run.text.replace(/[^\u0020-\u007E\u0600-\u06FF\u200C]/g, '');
      if (cleaned) {
        page.drawText(cleaned, { x: cursorX, y, size: fontSize, font, color });
        cursorX += font.widthOfTextAtSize(cleaned, fontSize);
      }
    }
  }
}

function extractPlainText(node: JSONContent | undefined): string {
  if (!node) return '';
  if (node.type === 'text') return node.text ?? '';
  if (node.type === 'hardBreak') return '\n';
  if (node.type === 'dynamicField') return String(node.attrs?.displayValue || '');
  if (node.type === 'footnoteRef') return `[${node.attrs?.number ?? 1}]`;
  if (node.type === 'mathFormula') return String(node.attrs?.formula || '');
  if (!Array.isArray(node.content)) return '';
  return node.content.map(extractPlainText).join('');
}

function hasBoldMark(node: JSONContent): boolean {
  if (node.type === 'heading') return true;
  if (!Array.isArray(node.content)) return false;
  const textNodes = node.content.filter((c) => c.type === 'text' && c.text?.trim());
  if (textNodes.length === 0) return false;
  return textNodes.every((t) =>
    (t.marks ?? []).some((m) => m.type === 'bold' || (m.type === 'textStyle' && Number(m.attrs?.fontWeight) >= 600))
  );
}

function extractFirstColor(node: JSONContent): string | undefined {
  for (const child of node.content ?? []) {
    const colorMark = (child.marks ?? []).find((m) => m.type === 'textStyle' && m.attrs?.color);
    if (colorMark?.attrs?.color) return String(colorMark.attrs.color);
  }
  return undefined;
}

function extractFirstFontSize(node: JSONContent, fallback: number): number {
  for (const child of node.content ?? []) {
    const fsMark = (child.marks ?? []).find((m) => m.type === 'textStyle' && m.attrs?.fontSize);
    if (fsMark?.attrs?.fontSize) {
      const parsed = parseFloat(String(fsMark.attrs.fontSize));
      if (!Number.isNaN(parsed)) return parsed;
    }
  }
  return fallback;
}

async function fetchFontBytes(url: string): Promise<ArrayBuffer> {
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`Unable to fetch local font ${url}`);
  return resp.arrayBuffer();
}

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

function resolvePdfSlot(
  doc: DocumentRecord,
  kind: 'header' | 'footer',
  pageIdx: number
): HeaderFooterSlotContent {
  const hf = doc.headerFooter;
  if (pageIdx === 0 && hf.differentFirstPage) {
    if (kind === 'header' && hf.firstPageHeader) return hf.firstPageHeader;
    if (kind === 'footer' && hf.firstPageFooter) return hf.firstPageFooter;
  }
  if (hf.differentOddEven && (pageIdx + 1) % 2 === 0) {
    if (kind === 'header' && hf.evenPageHeader) return hf.evenPageHeader;
    if (kind === 'footer' && hf.evenPageFooter) return hf.evenPageFooter;
  }
  return kind === 'header' ? hf.header : hf.footer;
}

/**
 * Generates a TRUE vector, embedded-font, selectable & searchable Persian RTL PDF
 * directly in the browser without rasterizing text to images.
 */
export async function generateVectorPdfBlob(
  doc: DocumentRecord,
  customFonts: CustomFontRecord[] = [],
  timeZone: string = 'Asia/Tehran'
): Promise<Blob> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  pdfDoc.setTitle(doc.title || 'سند ورد آنلاین');
  pdfDoc.setCreator('ورد آنلاین (Local-First Persian Word Processor)');

  // Load matching local TTF (or user-uploaded custom TTF/OTF) for embedding
  let regularBytes: ArrayBuffer;
  let boldBytes: ArrayBuffer;

  const customRegular = customFonts.find(
    (f) =>
      f.family.toLowerCase() === doc.defaultPersianFont.toLowerCase() &&
      (f.format === 'truetype' || f.format === 'opentype') &&
      f.weight <= 500
  );
  const customBold = customFonts.find(
    (f) =>
      f.family.toLowerCase() === doc.defaultPersianFont.toLowerCase() &&
      (f.format === 'truetype' || f.format === 'opentype') &&
      f.weight >= 600
  );

  const localPaths = getPdfTtfPathForFont(doc.defaultPersianFont);
  regularBytes = customRegular
    ? base64ToArrayBuffer(customRegular.dataBase64)
    : await fetchFontBytes(localPaths.regular);
  boldBytes = customBold
    ? base64ToArrayBuffer(customBold.dataBase64)
    : await fetchFontBytes(localPaths.bold);

  const fontRegular = await pdfDoc.embedFont(regularBytes, { subset: true });
  const fontBold = await pdfDoc.embedFont(boldBytes, { subset: true });

  const basePaper = PAPER_DIMENSIONS_MM[doc.pageSetup.paperSize] ?? PAPER_DIMENSIONS_MM.A4;
  const isLandscape = doc.pageSetup.orientation === 'landscape';
  const pageWidth = (isLandscape ? basePaper.height : basePaper.width) * MM_TO_PT;
  const pageHeight = (isLandscape ? basePaper.width : basePaper.height) * MM_TO_PT;

  const mTop = doc.pageSetup.margins.top * MM_TO_PT;
  const mBottom = doc.pageSetup.margins.bottom * MM_TO_PT;
  const mLeft = doc.pageSetup.margins.left * MM_TO_PT;
  const mRight = doc.pageSetup.margins.right * MM_TO_PT;
  const contentWidth = Math.max(120, pageWidth - mLeft - mRight);

  const pages: PDFPage[] = [];
  const bgColor = doc.pageSetup.backgroundColor && doc.pageSetup.backgroundColor !== '#ffffff'
    ? hexToPdfRgb(doc.pageSetup.backgroundColor)
    : null;

  const addNewPage = (): PDFPage => {
    const p = pdfDoc.addPage([pageWidth, pageHeight]);
    if (bgColor) {
      p.drawRectangle({ x: 0, y: 0, width: pageWidth, height: pageHeight, color: bgColor });
    }
    pages.push(p);
    return p;
  };

  let currentPage = addNewPage();
  let cursorY = pageHeight - mTop;

  const ensureSpace = (neededHeight: number) => {
    if (cursorY - neededHeight < mBottom) {
      currentPage = addNewPage();
      cursorY = pageHeight - mTop;
    }
  };

  const renderBlocks = async (nodes: JSONContent[] | undefined, indentPt = 0, listPrefix?: string) => {
    if (!nodes) return;
    let listIdx = 0;

    for (const node of nodes) {
      if (node.type === 'pageBreak') {
        currentPage = addNewPage();
        cursorY = pageHeight - mTop;
        continue;
      }

      if (node.type === 'horizontalRule' || node.type === 'sectionBreak') {
        ensureSpace(14);
        cursorY -= 6;
        currentPage.drawLine({
          start: { x: mLeft, y: cursorY },
          end: { x: pageWidth - mRight, y: cursorY },
          thickness: 0.75,
          color: rgb(0.65, 0.7, 0.76),
        });
        cursorY -= 8;
        continue;
      }

      if (node.type === 'image' && typeof node.attrs?.src === 'string') {
        try {
          const src = node.attrs.src;
          const isPng = src.startsWith('data:image/png');
          const b64 = src.split(',')[1];
          if (b64) {
            const bytes = base64ToArrayBuffer(b64);
            const embeddedImg = isPng ? await pdfDoc.embedPng(bytes) : await pdfDoc.embedJpg(bytes);
            const exactPxW = Number(node.attrs.widthPx || 0);
            const exactPxH = Number(node.attrs.heightPx || 0);
            const widthPct = Math.min(100, Math.max(15, parseInt(String(node.attrs.width || '65'), 10) || 65));
            const drawW =
              exactPxW > 0
                ? Math.min(contentWidth, (exactPxW * 72) / 96)
                : (contentWidth * widthPct) / 100;
            const naturalH =
              exactPxW > 0 && exactPxH > 0
                ? (exactPxH / exactPxW) * drawW
                : (embeddedImg.height / embeddedImg.width) * drawW;
            const drawH = Math.min(pageHeight - mTop - mBottom - 20, naturalH);
            ensureSpace(drawH + 12);
            const align = node.attrs.align || 'center';
            const imgX =
              align === 'left'
                ? mLeft
                : align === 'right'
                  ? pageWidth - mRight - drawW
                  : mLeft + (contentWidth - drawW) / 2;
            currentPage.drawImage(embeddedImg, {
              x: imgX,
              y: cursorY - drawH,
              width: drawW,
              height: drawH,
            });
            cursorY -= drawH + 10;
          }
        } catch {
          // skip malformed image
        }
        continue;
      }

      if (node.type === 'table' && Array.isArray(node.content)) {
        const rows = node.content.filter((r) => r.type === 'tableRow');
        for (const row of rows) {
          const rawCells = (row.content ?? []).filter(
            (c) => c.type === 'tableCell' || c.type === 'tableHeader'
          );
          if (rawCells.length === 0) continue;
          // Reverse cell order visually in RTL tables so first cell sits on the right
          const visualCells = doc.defaultDirection === 'rtl' ? [...rawCells].reverse() : rawCells;
          const colW = contentWidth / visualCells.length;
          const cellFontSize = Math.max(9, doc.defaultFontSize - 1);
          const cellLineH = cellFontSize * 1.55;

          const wrappedCells = visualCells.map((cell) => {
            const txt = applyDigitMode(normalizePersianCharacters(extractPlainText(cell)), doc.digitMode);
            const lines = wrapTextToLines(txt, fontRegular, cellFontSize, colW - 12);
            return { cell, lines };
          });
          const maxLines = Math.max(1, ...wrappedCells.map((c) => c.lines.length));
          const rowH = maxLines * cellLineH + 10;

          ensureSpace(rowH);

          wrappedCells.forEach(({ cell, lines }, colIdx) => {
            const cellX = mLeft + colIdx * colW;
            const cellY = cursorY - rowH;
            const isHeader = cell.type === 'tableHeader';
            const fillHex = cell.attrs?.backgroundColor || (isHeader ? '#e8eef7' : null);
            if (fillHex) {
              currentPage.drawRectangle({
                x: cellX,
                y: cellY,
                width: colW,
                height: rowH,
                color: hexToPdfRgb(fillHex),
              });
            }
            currentPage.drawRectangle({
              x: cellX,
              y: cellY,
              width: colW,
              height: rowH,
              borderColor: rgb(0.68, 0.74, 0.8),
              borderWidth: 0.6,
            });
            const f = isHeader ? fontBold : fontRegular;
            let textY = cursorY - cellLineH + 2;
            for (const line of lines) {
              drawAlignedBidiLine(
                currentPage,
                line,
                f,
                cellFontSize,
                cellX + 5,
                colW - 10,
                textY,
                doc.defaultDirection === 'rtl' ? 'right' : 'left',
                doc.defaultDirection,
                rgb(0.1, 0.12, 0.16)
              );
              textY -= cellLineH;
            }
          });

          cursorY -= rowH;
        }
        cursorY -= 8;
        continue;
      }

      if (node.type === 'bulletList' || node.type === 'orderedList') {
        let idx = 1;
        for (const item of node.content ?? []) {
          if (item.type === 'listItem') {
            const prefix =
              node.type === 'bulletList'
                ? '• '
                : `${applyDigitMode(String(idx), doc.digitMode)}. `;
            await renderBlocks(item.content, indentPt + 16, prefix);
            idx += 1;
          }
        }
        continue;
      }

      if (node.type === 'blockquote' || node.type === 'textBox') {
        await renderBlocks(node.content, indentPt + 14);
        continue;
      }

      if (node.type === 'tableOfContents') {
        const items = Array.isArray(node.attrs?.items)
          ? (node.attrs.items as Array<{ level: number; text: string }>)
          : [];
        ensureSpace(24);
        drawAlignedBidiLine(
          currentPage,
          'فهرست مطالب',
          fontBold,
          14,
          mLeft,
          contentWidth,
          cursorY - 14,
          'right',
          'rtl',
          rgb(0.17, 0.34, 0.6)
        );
        cursorY -= 24;
        for (const [i, item] of items.entries()) {
          ensureSpace(18);
          const line = `${applyDigitMode(String(i + 1), doc.digitMode)}. ${normalizePersianCharacters(item.text)}`;
          drawAlignedBidiLine(
            currentPage,
            line,
            fontRegular,
            10.5,
            mLeft,
            contentWidth - (item.level - 1) * 14,
            cursorY - 11,
            'right',
            'rtl',
            rgb(0.15, 0.2, 0.25)
          );
          cursorY -= 16;
        }
        cursorY -= 8;
        continue;
      }

      if (node.type === 'paragraph' || node.type === 'heading') {
        const isHeading = node.type === 'heading';
        const level = Number(node.attrs?.level || 1);
        const defaultSz = isHeading
          ? level === 1
            ? 18
            : level === 2
              ? 15
              : 13
          : doc.defaultFontSize;
        const fontSize = extractFirstFontSize(node, defaultSz);
        const font = hasBoldMark(node) ? fontBold : fontRegular;
        const color = hexToPdfRgb(extractFirstColor(node) || (isHeading ? '#2B579A' : '#111827'));
        const dir: 'rtl' | 'ltr' =
          (node.attrs?.dir as 'rtl' | 'ltr') || doc.defaultDirection;
        const align: 'right' | 'center' | 'left' | 'justify' =
          (node.attrs?.textAlign as 'right' | 'center' | 'left' | 'justify') ||
          (dir === 'rtl' ? 'right' : 'left');
        const lineHeightMult = parseFloat(String(node.attrs?.lineHeight || '1.65')) || 1.65;
        const lineH = fontSize * lineHeightMult;
        const extraIndent = indentPt + Number(node.attrs?.indentLevel || 0) * 18;
        const availW = Math.max(80, contentWidth - extraIndent);

        const rawText = extractPlainText(node);
        const prefixed = listPrefix && listIdx === 0 ? `${listPrefix}${rawText}` : rawText;
        listIdx += 1;
        const cleaned = applyDigitMode(normalizePersianCharacters(prefixed), doc.digitMode);

        if (!cleaned.trim()) {
          cursorY -= lineH * 0.7;
          continue;
        }

        const subParagraphs = cleaned.split('\n');
        for (const sub of subParagraphs) {
          const lines = wrapTextToLines(sub, font, fontSize, availW);
          for (const line of lines) {
            ensureSpace(lineH);
            const xStart = dir === 'rtl' ? mLeft : mLeft + extraIndent;
            drawAlignedBidiLine(
              currentPage,
              line,
              font,
              fontSize,
              xStart,
              availW,
              cursorY - fontSize,
              align,
              PERSIAN_CHAR_RE.test(line) ? dir : dir,
              color
            );
            cursorY -= lineH;
          }
        }
        cursorY -= isHeading ? 6 : 5;
      }
    }
  };

  await renderBlocks(doc.content.content);

  // Append Footnotes at the end if any exist
  if (doc.footnotes.length > 0) {
    ensureSpace(32);
    cursorY -= 12;
    currentPage.drawLine({
      start: { x: pageWidth - mRight - 140, y: cursorY },
      end: { x: pageWidth - mRight, y: cursorY },
      thickness: 0.7,
      color: rgb(0.55, 0.6, 0.65),
    });
    cursorY -= 14;
    for (const fn of doc.footnotes) {
      const txt = applyDigitMode(
        `[${fn.number}] ${normalizePersianCharacters(fn.text)}`,
        doc.digitMode
      );
      ensureSpace(16);
      drawAlignedBidiLine(
        currentPage,
        txt,
        fontRegular,
        9.5,
        mLeft,
        contentWidth,
        cursorY - 9.5,
        'right',
        'rtl',
        rgb(0.25, 0.3, 0.36)
      );
      cursorY -= 15;
    }
  }

  // Render Headers & Footers on all pages with accurate total page count
  if (doc.headerFooter.enabled) {
    const totalPages = pages.length;
    const headerDist = doc.pageSetup.headerDistance * MM_TO_PT;
    const footerDist = doc.pageSetup.footerDistance * MM_TO_PT;

    for (let pageIdx = 0; pageIdx < pages.length; pageIdx += 1) {
      const page = pages[pageIdx];
      const hSlot = resolvePdfSlot(doc, 'header', pageIdx);
      const fSlot = resolvePdfSlot(doc, 'footer', pageIdx);

      const drawSlotImages = async (slot: HeaderFooterSlotContent, isHeader: boolean) => {
        for (const hfImg of slot.images ?? []) {
          try {
            const isPng = hfImg.dataUrl.startsWith('data:image/png');
            const b64 = hfImg.dataUrl.split(',')[1];
            if (!b64) continue;
            const emb = isPng
              ? await pdfDoc.embedPng(base64ToArrayBuffer(b64))
              : await pdfDoc.embedJpg(base64ToArrayBuffer(b64));
            const drawW = hfImg.widthMm * MM_TO_PT;
            const drawH = hfImg.heightMm * MM_TO_PT;
            const x =
              typeof hfImg.offsetXMm === 'number'
                ? hfImg.offsetXMm * MM_TO_PT
                : hfImg.align === 'center'
                  ? (pageWidth - drawW) / 2
                  : hfImg.align === 'right'
                    ? Math.max(0, pageWidth - mRight - drawW)
                    : mLeft;
            const y =
              hfImg.positioning === 'anchor-page' && typeof hfImg.offsetYMm === 'number'
                ? pageHeight - hfImg.offsetYMm * MM_TO_PT - drawH
                : isHeader
                  ? pageHeight - headerDist - drawH
                  : footerDist;
            page.drawImage(emb, { x, y, width: drawW, height: drawH });
          } catch {
            // skip malformed image
          }
        }
      };

      const drawSlot = (slot: HeaderFooterSlotContent, yBase: number, isHeader: boolean) => {
        const parts: string[] = [];
        if (slot.rightText.trim()) parts.push(slot.rightText.trim());
        if (slot.centerText.trim()) parts.push(slot.centerText.trim());
        if (slot.leftText.trim()) parts.push(slot.leftText.trim());
        if (slot.showJalaliDate) {
          parts.push(
            slot.jalaliDateValue?.trim() ||
              formatJalaliSlash(getTodayJalali(timeZone), doc.digitMode !== 'english')
          );
        }
        if (slot.showPageNumber) {
          const p = applyDigitMode(String(pageIdx + 1), doc.digitMode);
          const t = applyDigitMode(String(totalPages), doc.digitMode);
          parts.push(slot.showTotalPages ? `صفحه ${p} از ${t}` : `صفحه ${p}`);
        }
        const combined = applyDigitMode(normalizePersianCharacters(parts.join('   |   ')), doc.digitMode);
        if (combined) {
          drawAlignedBidiLine(
            page,
            combined,
            fontRegular,
            slot.fontSize || 9,
            mLeft,
            contentWidth,
            yBase,
            'center',
            slot.direction,
            hexToPdfRgb(slot.color || '#475569')
          );
        }
        if (slot.showDivider) {
          const lineY = isHeader ? yBase - 6 : yBase + (slot.fontSize || 9) + 5;
          page.drawLine({
            start: { x: mLeft, y: lineY },
            end: { x: pageWidth - mRight, y: lineY },
            thickness: 0.6,
            color: hexToPdfRgb(slot.dividerColor || '#cbd5e1'),
          });
        }
      };

      await drawSlotImages(hSlot, true);
      await drawSlotImages(fSlot, false);
      drawSlot(hSlot, pageHeight - headerDist - 12, true);
      drawSlot(fSlot, footerDist + 6, false);
    }
  }

  const pdfBytes = await pdfDoc.save();
  return new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
}
