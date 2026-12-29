import type { JSONContent } from '@tiptap/react';
import JSZip from 'jszip';
import {
  DEFAULT_FOOTER_SLOT,
  DEFAULT_HEADER_FOOTER,
  DEFAULT_HEADER_SLOT,
  DEFAULT_PAGE_SETUP,
  PAPER_DIMENSIONS_MM,
  type AppSettings,
  type DocumentRecord,
  type HeaderFooterImageItem,
  type HeaderFooterSlotContent,
  type ImportReport,
  type PaperSize,
} from '@/types/document';
import { createBlankDocument, generateId } from '@/lib/storage';
import { computeTextStats, detectTextDirection, normalizePersianCharacters } from '@/lib/persian';

const TWIPS_PER_MM = 56.6929;
const EMU_PER_MM = 36000;
const EMU_PER_PX = 9525; // 914400 EMU/inch / 96 px/inch
const MM_TO_PX = 96 / 25.4;

function getChildByLocalName(parent: Element | null, localName: string): Element | null {
  if (!parent) return null;
  for (let i = 0; i < parent.children.length; i += 1) {
    const ch = parent.children[i];
    if (ch.localName === localName) return ch;
  }
  return null;
}

function getChildrenByLocalName(parent: Element | null, localName: string): Element[] {
  if (!parent) return [];
  const res: Element[] = [];
  for (let i = 0; i < parent.children.length; i += 1) {
    const ch = parent.children[i];
    if (ch.localName === localName) res.push(ch);
  }
  return res;
}

function findFirstDescendant(parent: Element | null, localName: string): Element | null {
  if (!parent) return null;
  const all = parent.getElementsByTagName('*');
  for (let i = 0; i < all.length; i += 1) {
    if (all[i].localName === localName) return all[i];
  }
  return null;
}

function getAttr(el: Element | null, localName: string): string | null {
  if (!el) return null;
  for (let i = 0; i < el.attributes.length; i += 1) {
    const a = el.attributes[i];
    if (a.localName === localName || a.name === localName) return a.value;
  }
  return null;
}

function uint8ToDataUrl(bytes: Uint8Array, fileName: string): string | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.emf') || lower.endsWith('.wmf')) {
    return null; // Vector Windows metafile not natively renderable in browser <img>
  }
  const mime = lower.endsWith('.png')
    ? 'image/png'
    : lower.endsWith('.gif')
      ? 'image/gif'
      : lower.endsWith('.webp')
        ? 'image/webp'
        : lower.endsWith('.svg')
          ? 'image/svg+xml'
          : lower.endsWith('.bmp')
            ? 'image/bmp'
            : 'image/jpeg';
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return `data:${mime};base64,${btoa(bin)}`;
}

function resolveZipTargetPath(baseDir: string, target: string): string {
  const cleaned = target.replace(/^\/+/, '');
  if (cleaned.startsWith('word/')) return cleaned;
  const stack = baseDir.split('/').filter(Boolean);
  for (const part of cleaned.split('/')) {
    if (part === '..') stack.pop();
    else if (part && part !== '.') stack.push(part);
  }
  return stack.join('/');
}

interface ParsedRels {
  media: Map<string, string>; // rId -> dataUrl
  links: Map<string, string>; // rId -> url
  parts: Map<string, string>; // rId -> zip path (e.g., word/header1.xml)
  unsupportedMedia: string[];
}

async function loadRelsFile(zip: JSZip, relsPath: string, baseDir = 'word'): Promise<ParsedRels> {
  const media = new Map<string, string>();
  const links = new Map<string, string>();
  const parts = new Map<string, string>();
  const unsupportedMedia: string[] = [];

  const file = zip.file(relsPath);
  if (!file) return { media, links, parts, unsupportedMedia };

  const xml = await file.async('string');
  const dom = new DOMParser().parseFromString(xml, 'application/xml');
  const relEls = dom.getElementsByTagName('Relationship');

  for (let i = 0; i < relEls.length; i += 1) {
    const rel = relEls[i];
    const id = rel.getAttribute('Id');
    const target = rel.getAttribute('Target');
    const type = rel.getAttribute('Type') ?? '';
    if (!id || !target) continue;

    if (type.includes('/hyperlink')) {
      links.set(id, target);
    } else if (type.includes('/image')) {
      const mediaPath = resolveZipTargetPath(baseDir, target);
      const mediaFile = zip.file(mediaPath);
      if (mediaFile) {
        const bytes = await mediaFile.async('uint8array');
        const dataUrl = uint8ToDataUrl(bytes, mediaPath);
        if (dataUrl) {
          media.set(id, dataUrl);
        } else {
          unsupportedMedia.push(mediaPath);
        }
      }
    } else if (type.includes('/header') || type.includes('/footer')) {
      parts.set(id, resolveZipTargetPath(baseDir, target));
    }
  }

  return { media, links, parts, unsupportedMedia };
}

function parseCssLengthToMm(raw: string | undefined): number | null {
  if (!raw) return null;
  const m = raw.trim().match(/^(-?\d+(?:\.\d+)?)(pt|px|in|cm|mm|emu)?$/i);
  if (!m) return null;
  const val = parseFloat(m[1]);
  const unit = (m[2] || 'pt').toLowerCase();
  if (Number.isNaN(val)) return null;
  switch (unit) {
    case 'mm':
      return val;
    case 'cm':
      return val * 10;
    case 'in':
      return val * 25.4;
    case 'pt':
      return (val * 25.4) / 72;
    case 'px':
      return (val * 25.4) / 96;
    case 'emu':
      return val / EMU_PER_MM;
    default:
      return val;
  }
}

interface ExtractedDrawing {
  dataUrl: string;
  widthMm: number;
  heightMm: number;
  widthPx: number;
  heightPx: number;
  align: 'right' | 'center' | 'left';
  wrap: 'inline' | 'float-right' | 'float-left';
  positioning: 'inline' | 'anchor-page' | 'anchor-margin';
  offsetXMm?: number;
  offsetYMm?: number;
  behindDoc?: boolean;
}

function extractDrawingFromContainer(
  el: Element,
  mediaMap: Map<string, string>,
  paragraphAlign: 'right' | 'center' | 'left',
  pageWidthMm: number,
  marginLeftMm: number,
  marginRightMm: number
): ExtractedDrawing[] {
  const results: ExtractedDrawing[] = [];
  const seenRIds = new Set<string>();

  const printableWidthMm = Math.max(80, pageWidthMm - marginLeftMm - marginRightMm);

  const parseDrawingMlNode = (node: Element, isAnchor: boolean) => {
    const blip = findFirstDescendant(node, 'blip');
    if (!blip) return;
    const rId = getAttr(blip, 'embed') || getAttr(blip, 'link');
    if (!rId || !mediaMap.has(rId)) return;
    const dataUrl = mediaMap.get(rId)!;

    // Exact EMU dimensions from wp:extent or a:ext
    const extent = getChildByLocalName(node, 'extent') || findFirstDescendant(node, 'ext');
    const cx = Number(getAttr(extent, 'cx') || 0);
    const cy = Number(getAttr(extent, 'cy') || 0);

    const widthMm = cx > 0 ? Math.round((cx / EMU_PER_MM) * 10) / 10 : 80;
    const heightMm = cy > 0 ? Math.round((cy / EMU_PER_MM) * 10) / 10 : 40;
    const widthPx = cx > 0 ? Math.round(cx / EMU_PER_PX) : Math.round(widthMm * MM_TO_PX);
    const heightPx = cy > 0 ? Math.round(cy / EMU_PER_PX) : Math.round(heightMm * MM_TO_PX);

    let align: 'right' | 'center' | 'left' = paragraphAlign;
    let wrap: 'inline' | 'float-right' | 'float-left' = 'inline';
    let positioning: 'inline' | 'anchor-page' | 'anchor-margin' = 'inline';
    let offsetXMm: number | undefined;
    let offsetYMm: number | undefined;
    let behindDoc = false;

    if (isAnchor) {
      behindDoc = getAttr(node, 'behindDoc') === '1';
      const posH = getChildByLocalName(node, 'positionH');
      const posV = getChildByLocalName(node, 'positionV');
      const relH = getAttr(posH, 'relativeFrom') || 'column';
      const relV = getAttr(posV, 'relativeFrom') || 'paragraph';

      positioning =
        relH === 'page' || relV === 'page' || behindDoc ? 'anchor-page' : 'anchor-margin';

      const alignEl = getChildByLocalName(posH, 'align');
      const offsetHEl = getChildByLocalName(posH, 'posOffset');
      const offsetVEl = getChildByLocalName(posV, 'posOffset');

      if (offsetHEl && offsetHEl.textContent) {
        const emuX = Number(offsetHEl.textContent.trim());
        if (!Number.isNaN(emuX)) {
          offsetXMm = Math.round((emuX / EMU_PER_MM) * 10) / 10;
        }
      }
      if (offsetVEl && offsetVEl.textContent) {
        const emuY = Number(offsetVEl.textContent.trim());
        if (!Number.isNaN(emuY)) {
          offsetYMm = Math.round((emuY / EMU_PER_MM) * 10) / 10;
        }
      }

      if (alignEl?.textContent) {
        const a = alignEl.textContent.trim().toLowerCase();
        if (a === 'left' || a === 'inside') align = 'left';
        else if (a === 'right' || a === 'outside') align = 'right';
        else if (a === 'center') align = 'center';
      } else if (typeof offsetXMm === 'number') {
        const refW = positioning === 'anchor-page' ? pageWidthMm : printableWidthMm;
        const centerOfImg = offsetXMm + widthMm / 2;
        if (Math.abs(centerOfImg - refW / 2) < refW * 0.14 || widthMm > refW * 0.8) {
          align = 'center';
        } else if (centerOfImg < refW * 0.45) {
          align = 'left';
        } else {
          align = 'right';
        }
      }

      // Check Word wrapping mode (wrapSquare / wrapTight -> float; wrapTopAndBottom / wrapNone -> inline)
      const hasSquareOrTight =
        Boolean(getChildByLocalName(node, 'wrapSquare')) ||
        Boolean(getChildByLocalName(node, 'wrapTight')) ||
        Boolean(getChildByLocalName(node, 'wrapThrough'));
      if (hasSquareOrTight && widthMm < printableWidthMm * 0.72) {
        wrap = align === 'left' ? 'float-left' : 'float-right';
      } else {
        wrap = 'inline';
      }
    }

    seenRIds.add(rId);
    results.push({
      dataUrl,
      widthMm,
      heightMm,
      widthPx,
      heightPx,
      align,
      wrap,
      positioning,
      offsetXMm,
      offsetYMm,
      behindDoc,
    });
  };

  const parseVmlPict = (pictEl: Element) => {
    const shapes = [
      ...getChildrenByLocalName(pictEl, 'shape'),
      ...getChildrenByLocalName(pictEl, 'rect'),
      ...getChildrenByLocalName(pictEl, 'oval'),
    ];
    const candidates = shapes.length > 0 ? shapes : [pictEl];
    for (const shape of candidates) {
      const imgData = findFirstDescendant(shape, 'imagedata');
      if (!imgData) continue;
      const rId = getAttr(imgData, 'id') || getAttr(imgData, 'relid') || getAttr(imgData, 'href');
      if (!rId || !mediaMap.has(rId) || seenRIds.has(rId)) continue;
      const styleStr = getAttr(shape, 'style') || '';
      const styleMap = new Map<string, string>();
      styleStr.split(';').forEach((pair) => {
        const [k, v] = pair.split(':');
        if (k && v) styleMap.set(k.trim().toLowerCase(), v.trim());
      });
      const widthMm = parseCssLengthToMm(styleMap.get('width')) ?? 80;
      const heightMm = parseCssLengthToMm(styleMap.get('height')) ?? 40;
      const marginLeft = parseCssLengthToMm(styleMap.get('margin-left'));
      const marginTop = parseCssLengthToMm(styleMap.get('margin-top'));
      const isAbsolute = styleMap.get('position') === 'absolute';
      const zIdx = Number(styleMap.get('z-index') || 0);

      seenRIds.add(rId);
      results.push({
        dataUrl: mediaMap.get(rId)!,
        widthMm: Math.round(widthMm * 10) / 10,
        heightMm: Math.round(heightMm * 10) / 10,
        widthPx: Math.round(widthMm * MM_TO_PX),
        heightPx: Math.round(heightMm * MM_TO_PX),
        align: paragraphAlign,
        wrap: 'inline',
        positioning: isAbsolute ? 'anchor-page' : 'inline',
        offsetXMm: marginLeft ?? undefined,
        offsetYMm: marginTop ?? undefined,
        behindDoc: zIdx < 0,
      });
    }
  };

  // Handle mc:AlternateContent cleanly so Choice & Fallback NEVER duplicate the same image
  const walk = (node: Element) => {
    if (node.localName === 'AlternateContent') {
      const choice = getChildByLocalName(node, 'Choice');
      const fallback = getChildByLocalName(node, 'Fallback');
      const beforeCount = results.length;
      if (choice) walk(choice);
      if (results.length === beforeCount && fallback) walk(fallback);
      return;
    }
    if (node.localName === 'inline') {
      parseDrawingMlNode(node, false);
      return;
    }
    if (node.localName === 'anchor') {
      parseDrawingMlNode(node, true);
      return;
    }
    if (node.localName === 'pict') {
      parseVmlPict(node);
      return;
    }
    for (let i = 0; i < node.children.length; i += 1) {
      walk(node.children[i]);
    }
  };

  walk(el);
  return results;
}

function detectPaperSizeFromTwips(wTwips: number, hTwips: number): {
  paperSize: PaperSize;
  orientation: 'portrait' | 'landscape';
} {
  const wMm = wTwips / TWIPS_PER_MM;
  const hMm = hTwips / TWIPS_PER_MM;
  const orientation: 'portrait' | 'landscape' = wMm > hMm ? 'landscape' : 'portrait';
  const shortSide = Math.min(wMm, hMm);
  const longSide = Math.max(wMm, hMm);

  let best: PaperSize = 'A4';
  let minDiff = Infinity;
  for (const key of Object.keys(PAPER_DIMENSIONS_MM) as PaperSize[]) {
    const dim = PAPER_DIMENSIONS_MM[key];
    const diff = Math.abs(dim.width - shortSide) + Math.abs(dim.height - longSide);
    if (diff < minDiff) {
      minDiff = diff;
      best = key;
    }
  }
  return { paperSize: best, orientation };
}

function parseDocxParagraph(
  pEl: Element,
  rels: ParsedRels,
  detectedFonts: Set<string>,
  pageWidthMm: number,
  marginLeftMm: number,
  marginRightMm: number
): JSONContent[] {
  const results: JSONContent[] = [];
  const pPr = getChildByLocalName(pEl, 'pPr');
  const pStyle = getAttr(getChildByLocalName(pPr, 'pStyle'), 'val') ?? '';
  const bidiEl = getChildByLocalName(pPr, 'bidi');
  const jcVal = getAttr(getChildByLocalName(pPr, 'jc'), 'val');

  let textAlign: 'right' | 'center' | 'left' | 'justify' | undefined;
  if (jcVal === 'center') textAlign = 'center';
  else if (jcVal === 'both' || jcVal === 'distribute') textAlign = 'justify';
  else if (jcVal === 'left' || jcVal === 'start') textAlign = 'left';
  else if (jcVal === 'right' || jcVal === 'end') textAlign = 'right';

  const imgFallbackAlign: 'right' | 'center' | 'left' =
    textAlign === 'left' || textAlign === 'center' || textAlign === 'right' ? textAlign : 'center';

  let headingLevel: number | null = null;
  const headingMatch = pStyle.match(/Heading([1-3])/i);
  if (headingMatch) headingLevel = Number(headingMatch[1]);
  else if (/^Title$/i.test(pStyle)) headingLevel = 1;

  // Ordered sequence of text buffers & block images so images NEVER jump out of place!
  type Segment =
    | { kind: 'inline'; nodes: JSONContent[]; textAcc: string }
    | { kind: 'image'; drawing: ExtractedDrawing }
    | { kind: 'pageBreak' };

  const segments: Segment[] = [];
  const pushInline = (node: JSONContent, rawTxt = '') => {
    const last = segments[segments.length - 1];
    if (last && last.kind === 'inline') {
      last.nodes.push(node);
      last.textAcc += rawTxt;
    } else {
      segments.push({ kind: 'inline', nodes: [node], textAcc: rawTxt });
    }
  };

  let allTextAcc = '';

  const processRun = (rEl: Element, linkHref?: string) => {
    const rPr = getChildByLocalName(rEl, 'rPr');
    const marks: NonNullable<JSONContent['marks']> = [];

    const hasOn = (name: string) => {
      const el = getChildByLocalName(rPr, name);
      if (!el) return false;
      const val = getAttr(el, 'val');
      return val !== '0' && val !== 'false' && val !== 'none';
    };

    if (hasOn('b') || hasOn('bCs')) marks.push({ type: 'bold' });
    if (hasOn('i') || hasOn('iCs')) marks.push({ type: 'italic' });
    if (hasOn('u')) marks.push({ type: 'underline' });
    if (hasOn('strike') || hasOn('dstrike')) marks.push({ type: 'strike' });

    const vertAlign = getAttr(getChildByLocalName(rPr, 'vertAlign'), 'val');
    if (vertAlign === 'superscript') marks.push({ type: 'superscript' });
    if (vertAlign === 'subscript') marks.push({ type: 'subscript' });

    const highlightVal = getAttr(getChildByLocalName(rPr, 'highlight'), 'val');
    if (highlightVal && highlightVal !== 'none') {
      marks.push({
        type: 'highlight',
        attrs: { color: highlightVal === 'yellow' ? '#fef08a' : highlightVal },
      });
    }

    const textStyleAttrs: Record<string, string> = {};
    const colorVal = getAttr(getChildByLocalName(rPr, 'color'), 'val');
    if (colorVal && colorVal !== 'auto') {
      textStyleAttrs.color = `#${colorVal.replace(/^#/, '')}`;
    }

    const rFonts = getChildByLocalName(rPr, 'rFonts');
    const csFont = getAttr(rFonts, 'cs');
    const asciiFont = getAttr(rFonts, 'ascii') || getAttr(rFonts, 'hAnsi');
    const chosenFont = csFont || asciiFont;
    if (chosenFont) {
      detectedFonts.add(chosenFont);
      textStyleAttrs.fontFamily = chosenFont;
    }

    const szVal =
      getAttr(getChildByLocalName(rPr, 'szCs'), 'val') ||
      getAttr(getChildByLocalName(rPr, 'sz'), 'val');
    if (szVal && !Number.isNaN(Number(szVal))) {
      textStyleAttrs.fontSize = `${Number(szVal) / 2}pt`;
    }

    if (Object.keys(textStyleAttrs).length > 0) {
      marks.push({ type: 'textStyle', attrs: textStyleAttrs });
    }
    if (linkHref) {
      marks.push({ type: 'link', attrs: { href: linkHref } });
    }

    for (let i = 0; i < rEl.children.length; i += 1) {
      const ch = rEl.children[i];
      if (ch.localName === 't') {
        const txt = normalizePersianCharacters(ch.textContent || '');
        if (txt) {
          allTextAcc += txt;
          pushInline(
            {
              type: 'text',
              text: txt,
              ...(marks.length > 0 ? { marks } : {}),
            },
            txt
          );
        }
      } else if (ch.localName === 'tab') {
        pushInline({ type: 'text', text: '    ' }, ' ');
      } else if (ch.localName === 'br') {
        const brType = getAttr(ch, 'type');
        if (brType === 'page') segments.push({ kind: 'pageBreak' });
        else pushInline({ type: 'hardBreak' });
      } else if (
        ch.localName === 'drawing' ||
        ch.localName === 'pict' ||
        ch.localName === 'AlternateContent'
      ) {
        const drawings = extractDrawingFromContainer(
          ch,
          rels.media,
          imgFallbackAlign,
          pageWidthMm,
          marginLeftMm,
          marginRightMm
        );
        for (const d of drawings) {
          segments.push({ kind: 'image', drawing: d });
        }
      }
    }
  };

  const walkParagraphChildren = (parent: Element) => {
    for (let i = 0; i < parent.children.length; i += 1) {
      const ch = parent.children[i];
      if (ch.localName === 'r') {
        processRun(ch);
      } else if (ch.localName === 'hyperlink') {
        const rId = getAttr(ch, 'id');
        const href = (rId && rels.links.get(rId)) || '#';
        for (const r of getChildrenByLocalName(ch, 'r')) {
          processRun(r, href);
        }
      } else if (ch.localName === 'sdt') {
        const sdtContent = getChildByLocalName(ch, 'sdtContent');
        if (sdtContent) walkParagraphChildren(sdtContent);
      } else if (ch.localName === 'ins') {
        walkParagraphChildren(ch);
      }
    }
  };

  walkParagraphChildren(pEl);

  const detectedDir = bidiEl
    ? getAttr(bidiEl, 'val') === '0'
      ? 'ltr'
      : 'rtl'
    : detectTextDirection(allTextAcc, 'rtl');

  const blockAttrs: Record<string, unknown> = {
    dir: detectedDir,
    textAlign: textAlign ?? (detectedDir === 'rtl' ? 'right' : 'left'),
  };

  const printablePx = Math.max(200, Math.round((pageWidthMm - marginLeftMm - marginRightMm) * MM_TO_PX));

  if (segments.length === 0) {
    results.push(
      headingLevel
        ? { type: 'heading', attrs: { ...blockAttrs, level: headingLevel }, content: [] }
        : { type: 'paragraph', attrs: blockAttrs, content: [] }
    );
    return results;
  }

  let headingUsed = false;
  for (const seg of segments) {
    if (seg.kind === 'pageBreak') {
      results.push({ type: 'pageBreak' });
    } else if (seg.kind === 'image') {
      const d = seg.drawing;
      const pct = Math.min(100, Math.max(8, Math.round((d.widthPx / printablePx) * 100)));
      results.push({
        type: 'image',
        attrs: {
          src: d.dataUrl,
          width: `${pct}%`,
          widthPx: d.widthPx,
          heightPx: d.heightPx,
          align: d.align,
          wrap: d.wrap,
        },
      });
    } else if (seg.kind === 'inline') {
      if (headingLevel && !headingUsed) {
        headingUsed = true;
        results.push({
          type: 'heading',
          attrs: { ...blockAttrs, level: headingLevel },
          content: seg.nodes,
        });
      } else {
        results.push({
          type: 'paragraph',
          attrs: blockAttrs,
          content: seg.nodes,
        });
      }
    }
  }

  return results;
}

async function parseHeaderFooterPart(
  zip: JSZip,
  partPath: string,
  isHeader: boolean,
  pageWidthMm: number,
  marginLeftMm: number,
  marginRightMm: number
): Promise<{ slot: HeaderFooterSlotContent; imageCount: number; hasContent: boolean; unsupportedMedia: string[] }> {
  const baseSlot: HeaderFooterSlotContent = isHeader
    ? { ...DEFAULT_HEADER_SLOT, images: [] }
    : { ...DEFAULT_FOOTER_SLOT, images: [] };

  const xmlFile = zip.file(partPath);
  if (!xmlFile) {
    return { slot: baseSlot, imageCount: 0, hasContent: false, unsupportedMedia: [] };
  }

  const partFileName = partPath.split('/').pop() || '';
  const relsPath = `word/_rels/${partFileName}.rels`;
  const partRels = await loadRelsFile(zip, relsPath, 'word');

  const xml = await xmlFile.async('string');
  const dom = new DOMParser().parseFromString(xml, 'application/xml');

  const rightLines: string[] = [];
  const centerLines: string[] = [];
  const leftLines: string[] = [];
  const images: HeaderFooterImageItem[] = [];
  let hasPageNumberField = false;
  let hasNumPagesField = false;

  // Check for PAGE / NUMPAGES Word fields
  const instrTexts = dom.getElementsByTagNameNS('*', 'instrText');
  for (let i = 0; i < instrTexts.length; i += 1) {
    const t = (instrTexts[i].textContent || '').toUpperCase();
    if (t.includes('NUMPAGES')) hasNumPagesField = true;
    else if (t.includes('PAGE')) hasPageNumberField = true;
  }
  const fldSimples = dom.getElementsByTagNameNS('*', 'fldSimple');
  for (let i = 0; i < fldSimples.length; i += 1) {
    const instr = (getAttr(fldSimples[i], 'instr') || '').toUpperCase();
    if (instr.includes('NUMPAGES')) hasNumPagesField = true;
    else if (instr.includes('PAGE')) hasPageNumberField = true;
  }

  // Extract ALL paragraphs (including inside header/footer tables & sdt blocks)
  const paragraphs = dom.getElementsByTagNameNS('*', 'p');
  for (let i = 0; i < paragraphs.length; i += 1) {
    const pEl = paragraphs[i];
    const pPr = getChildByLocalName(pEl, 'pPr');
    const jcVal = getAttr(getChildByLocalName(pPr, 'jc'), 'val');
    const bidiEl = getChildByLocalName(pPr, 'bidi');
    const pDir: 'rtl' | 'ltr' = bidiEl
      ? getAttr(bidiEl, 'val') === '0'
        ? 'ltr'
        : 'rtl'
      : 'rtl';

    let pAlign: 'right' | 'center' | 'left' = pDir === 'rtl' ? 'right' : 'left';
    if (jcVal === 'center') pAlign = 'center';
    else if (jcVal === 'left' || jcVal === 'start') pAlign = 'left';
    else if (jcVal === 'right' || jcVal === 'end') pAlign = 'right';

    // Extract images inside this header/footer paragraph
    for (let c = 0; c < pEl.children.length; c += 1) {
      const ch = pEl.children[c];
      if (ch.localName === 'r' || ch.localName === 'sdt') {
        const drawings = extractDrawingFromContainer(
          ch,
          partRels.media,
          pAlign,
          pageWidthMm,
          marginLeftMm,
          marginRightMm
        );
        for (const d of drawings) {
          images.push({
            id: generateId('hfimg'),
            dataUrl: d.dataUrl,
            widthMm: d.widthMm,
            heightMm: d.heightMm,
            align: d.align,
            positioning: d.positioning,
            offsetXMm: d.offsetXMm,
            offsetYMm: d.offsetYMm,
            behindDoc: d.behindDoc,
          });
        }
      }
    }

    // Collect text inside this paragraph (avoiding nested txbx duplicates)
    let pText = '';
    const runs = getChildrenByLocalName(pEl, 'r');
    for (const r of runs) {
      for (const t of getChildrenByLocalName(r, 't')) {
        pText += t.textContent || '';
      }
    }
    pText = normalizePersianCharacters(pText.trim());
    if (pText) {
      if (pAlign === 'center') centerLines.push(pText);
      else if (pAlign === 'left') leftLines.push(pText);
      else rightLines.push(pText);
    }
  }

  baseSlot.rightText = rightLines.join(' — ');
  baseSlot.centerText = centerLines.join(' — ');
  baseSlot.leftText = leftLines.join(' — ');
  baseSlot.images = images;
  baseSlot.showPageNumber = hasPageNumberField;
  baseSlot.showTotalPages = hasNumPagesField;

  const hasContent =
    images.length > 0 ||
    Boolean(baseSlot.rightText || baseSlot.centerText || baseSlot.leftText) ||
    hasPageNumberField;

  return {
    slot: baseSlot,
    imageCount: images.length,
    hasContent,
    unsupportedMedia: partRels.unsupportedMedia,
  };
}

async function importDocxFile(
  file: File,
  settings: AppSettings,
  onProgress?: (pct: number, label: string) => void
): Promise<{ doc: DocumentRecord; report: ImportReport }> {
  onProgress?.(10, 'در حال باز کردن بسته OOXML...');
  const arrayBuffer = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(arrayBuffer);

  const docXmlFile = zip.file('word/document.xml');
  if (!docXmlFile) {
    throw new Error('فایل DOCX معتبر نیست (word/document.xml یافت نشد).');
  }

  onProgress?.(25, 'در حال استخراج تصاویر، روابط و تنظیمات صفحه...');
  const docRels = await loadRelsFile(zip, 'word/_rels/document.xml.rels', 'word');

  const docXml = await docXmlFile.async('string');
  const xmlDoc = new DOMParser().parseFromString(docXml, 'application/xml');
  const body = xmlDoc.getElementsByTagNameNS('*', 'body')[0];
  if (!body) {
    throw new Error('محتوای بدنه سند DOCX قابل خواندن نیست.');
  }

  // Parse Page Setup FIRST so we know exact page width & margins for image sizing
  const pageSetup = structuredClone(DEFAULT_PAGE_SETUP);
  const sectPr = getChildByLocalName(body, 'sectPr') || findFirstDescendant(body, 'sectPr');
  if (sectPr) {
    const pgSz = getChildByLocalName(sectPr, 'pgSz');
    if (pgSz) {
      const wTw = Number(getAttr(pgSz, 'w') || 0);
      const hTw = Number(getAttr(pgSz, 'h') || 0);
      if (wTw > 0 && hTw > 0) {
        const detected = detectPaperSizeFromTwips(wTw, hTw);
        pageSetup.paperSize = detected.paperSize;
        pageSetup.orientation = detected.orientation;
      }
      if (getAttr(pgSz, 'orient') === 'landscape') {
        pageSetup.orientation = 'landscape';
      }
    }
    const pgMar = getChildByLocalName(sectPr, 'pgMar');
    if (pgMar) {
      const parseMm = (attrName: string, fb: number) => {
        const v = Number(getAttr(pgMar, attrName));
        return !Number.isNaN(v) && v >= 0 ? Math.round((v / TWIPS_PER_MM) * 10) / 10 : fb;
      };
      pageSetup.margins = {
        top: parseMm('top', pageSetup.margins.top),
        bottom: parseMm('bottom', pageSetup.margins.bottom),
        right: parseMm('right', pageSetup.margins.right),
        left: parseMm('left', pageSetup.margins.left),
      };
      pageSetup.headerDistance = parseMm('header', pageSetup.headerDistance);
      pageSetup.footerDistance = parseMm('footer', pageSetup.footerDistance);
    }
  }

  const basePaper = PAPER_DIMENSIONS_MM[pageSetup.paperSize] ?? PAPER_DIMENSIONS_MM.A4;
  const pageWidthMm = pageSetup.orientation === 'portrait' ? basePaper.width : basePaper.height;

  onProgress?.(50, 'در حال تحلیل پاراگراف‌ها، تصاویر و جداول در مکان دقیق...');
  const detectedFonts = new Set<string>();
  const blocks: JSONContent[] = [];
  let paragraphCount = 0;
  let tableCount = 0;
  let bodyImageCount = 0;
  const warnings: string[] = [];

  if (docRels.unsupportedMedia.length > 0) {
    warnings.push(
      `${docRels.unsupportedMedia.length} تصویر با فرمت قدیمی ویندوز (EMF/WMF) قابل نمایش مستقیم در مرورگر نبود؛ در Word آن را به PNG/JPG تبدیل کنید.`
    );
  }

  const processBodyElement = (el: Element) => {
    if (el.localName === 'p') {
      const parsed = parseDocxParagraph(
        el,
        docRels,
        detectedFonts,
        pageWidthMm,
        pageSetup.margins.left,
        pageSetup.margins.right
      );
      bodyImageCount += parsed.filter((n) => n.type === 'image').length;
      blocks.push(...parsed);
      paragraphCount += 1;
    } else if (el.localName === 'sdt') {
      const sdtContent = getChildByLocalName(el, 'sdtContent');
      if (sdtContent) {
        for (let k = 0; k < sdtContent.children.length; k += 1) {
          processBodyElement(sdtContent.children[k]);
        }
      }
    } else if (el.localName === 'tbl') {
      tableCount += 1;
      const trEls = getChildrenByLocalName(el, 'tr');
      const rows: JSONContent[] = [];
      trEls.forEach((tr, rowIdx) => {
        const tcEls = getChildrenByLocalName(tr, 'tc');
        const cells: JSONContent[] = tcEls.map((tc) => {
          const tcPr = getChildByLocalName(tc, 'tcPr');
          const shdFill = getAttr(getChildByLocalName(tcPr, 'shd'), 'fill');
          const gridSpan = Number(getAttr(getChildByLocalName(tcPr, 'gridSpan'), 'val') || 1);
          const cellParagraphs: JSONContent[] = [];
          for (const p of getChildrenByLocalName(tc, 'p')) {
            const parsed = parseDocxParagraph(
              p,
              docRels,
              detectedFonts,
              pageWidthMm,
              pageSetup.margins.left,
              pageSetup.margins.right
            );
            bodyImageCount += parsed.filter((n) => n.type === 'image').length;
            cellParagraphs.push(...parsed);
          }
          return {
            type: rowIdx === 0 ? 'tableHeader' : 'tableCell',
            attrs: {
              colspan: gridSpan,
              ...(shdFill && shdFill !== 'auto' ? { backgroundColor: `#${shdFill}` } : {}),
            },
            content:
              cellParagraphs.length > 0
                ? cellParagraphs
                : [{ type: 'paragraph', content: [] }],
          };
        });
        if (cells.length > 0) {
          rows.push({ type: 'tableRow', content: cells });
        }
      });
      if (rows.length > 0) {
        blocks.push({ type: 'table', content: rows });
      }
    }
  };

  for (let i = 0; i < body.children.length; i += 1) {
    processBodyElement(body.children[i]);
  }

  // Parse Headers & Footers (including ALL embedded letterhead images & exact dimensions!)
  onProgress?.(78, 'در حال استخراج سربرگ، پابرگ و تصاویر آن‌ها...');
  const headerFooter = structuredClone(DEFAULT_HEADER_FOOTER);
  let hasHeaderFooter = false;
  let hfImageCount = 0;

  const headerRefs = new Map<string, string>(); // 'default' | 'first' | 'even' -> zip path
  const footerRefs = new Map<string, string>();

  if (sectPr) {
    for (const ref of getChildrenByLocalName(sectPr, 'headerReference')) {
      const kind = getAttr(ref, 'type') || 'default';
      const rId = getAttr(ref, 'id');
      const targetPath = rId ? docRels.parts.get(rId) : undefined;
      if (targetPath) headerRefs.set(kind, targetPath);
    }
    for (const ref of getChildrenByLocalName(sectPr, 'footerReference')) {
      const kind = getAttr(ref, 'type') || 'default';
      const rId = getAttr(ref, 'id');
      const targetPath = rId ? docRels.parts.get(rId) : undefined;
      if (targetPath) footerRefs.set(kind, targetPath);
    }
    if (getChildByLocalName(sectPr, 'titlePg')) {
      headerFooter.differentFirstPage = true;
    }
  }

  // Fallback if references were missing from sectPr
  if (headerRefs.size === 0) {
    const fallbackH = ['word/header1.xml', 'word/header2.xml', 'word/header3.xml'].find((p) =>
      zip.file(p)
    );
    if (fallbackH) headerRefs.set('default', fallbackH);
  }
  if (footerRefs.size === 0) {
    const fallbackF = ['word/footer1.xml', 'word/footer2.xml', 'word/footer3.xml'].find((p) =>
      zip.file(p)
    );
    if (fallbackF) footerRefs.set('default', fallbackF);
  }

  for (const [kind, partPath] of headerRefs.entries()) {
    const parsed = await parseHeaderFooterPart(
      zip,
      partPath,
      true,
      pageWidthMm,
      pageSetup.margins.left,
      pageSetup.margins.right
    );
    hfImageCount += parsed.imageCount;
    if (parsed.unsupportedMedia.length > 0) {
      warnings.push('برخی تصاویر سربرگ با فرمت EMF/WMF بودند و برای نمایش در وب نیاز به PNG/JPG دارند.');
    }
    if (parsed.hasContent) {
      hasHeaderFooter = true;
      headerFooter.enabled = true;
      if (kind === 'first') {
        headerFooter.differentFirstPage = true;
        headerFooter.firstPageHeader = parsed.slot;
      } else if (kind === 'even') {
        headerFooter.differentOddEven = true;
        headerFooter.evenPageHeader = parsed.slot;
      } else {
        headerFooter.header = parsed.slot;
      }
    }
  }

  for (const [kind, partPath] of footerRefs.entries()) {
    const parsed = await parseHeaderFooterPart(
      zip,
      partPath,
      false,
      pageWidthMm,
      pageSetup.margins.left,
      pageSetup.margins.right
    );
    hfImageCount += parsed.imageCount;
    if (parsed.unsupportedMedia.length > 0) {
      warnings.push('برخی تصاویر پابرگ با فرمت EMF/WMF بودند و برای نمایش در وب نیاز به PNG/JPG دارند.');
    }
    if (parsed.hasContent) {
      hasHeaderFooter = true;
      headerFooter.enabled = true;
      if (kind === 'first') {
        headerFooter.differentFirstPage = true;
        headerFooter.firstPageFooter = parsed.slot;
      } else if (kind === 'even') {
        headerFooter.differentOddEven = true;
        headerFooter.evenPageFooter = parsed.slot;
      } else {
        headerFooter.footer = parsed.slot;
      }
    }
  }

  // If titlePg was set with only first-page header/footer and default was empty, keep default clean
  if (zip.file('word/charts/chart1.xml')) {
    warnings.push('نمودارهای پیشرفته (Word Charts) به‌صورت مستقیم وارد نشدند.');
  }
  if (zip.file('word/comments.xml')) {
    warnings.push('دیدگاه‌های Word در نسخه فعلی واردساز به‌صورت خودکار منتقل نمی‌شوند.');
  }

  onProgress?.(100, 'وارد کردن سند تکمیل شد');
  const title = file.name.replace(/\.docx$/i, '') || 'سند واردشده';
  const plainTextLines = blocks
    .filter((b) => b.type === 'paragraph' || b.type === 'heading')
    .map((b) => (b.content ?? []).map((c) => c.text ?? '').join(''));
  const plain = plainTextLines.join('\n');
  const stats = computeTextStats(plain);

  const doc = createBlankDocument(settings, {
    title,
    content: {
      type: 'doc',
      content: blocks.length > 0 ? blocks : [{ type: 'paragraph', content: [] }],
    },
    plainTextPreview: plainTextLines.filter(Boolean).slice(0, 3).join(' ').slice(0, 180),
    pageSetup,
    headerFooter,
    wordCount: stats.words,
    charCount: stats.charsWithSpaces,
  });

  const totalImages = bodyImageCount + hfImageCount;
  const preserved = [
    `${paragraphCount} پاراگراف و تیتر با حفظ جهت RTL/LTR`,
    ...(tableCount > 0 ? [`${tableCount} جدول`] : []),
    ...(bodyImageCount > 0 ? [`${bodyImageCount} تصویر داخل متن با ابعاد و مکان دقیق`] : []),
    ...(hfImageCount > 0 ? [`${hfImageCount} تصویر سربرگ و پابرگ با ابعاد واقعی`] : []),
    ...(hasHeaderFooter ? ['ساختار سربرگ و پابرگ (شامل متن، تصاویر و شماره صفحه)'] : []),
    `اندازه کاغذ (${pageSetup.paperSize})، جهت صفحه و حاشیه‌ها`,
  ];

  const report: ImportReport = {
    fileName: file.name,
    format: 'DOCX',
    importedTitle: title,
    paragraphCount,
    tableCount,
    imageCount: totalImages,
    detectedFonts: Array.from(detectedFonts),
    preserved,
    warnings,
    hasHeaderFooter,
  };

  return { doc, report };
}

function stripRtfToPlainText(rtf: string): string {
  let out = rtf.replace(/\\u(-?\d+)\??/g, (_, numStr) => {
    let code = Number(numStr);
    if (code < 0) code += 65536;
    return String.fromCharCode(code);
  });
  out = out.replace(/\\par\b/g, '\n').replace(/\\line\b/g, '\n');
  out = out.replace(/\{\\\*[^}]*\}/g, '');
  out = out.replace(/\\fonttbl\{[^}]*\}/g, '');
  out = out.replace(/\\[a-zA-Z]+-?\d*\s?/g, '');
  out = out.replace(/[{}]/g, '');
  return normalizePersianCharacters(out.trim());
}

export async function importDocumentFile(
  file: File,
  settings: AppSettings,
  onProgress?: (pct: number, label: string) => void
): Promise<{ doc: DocumentRecord; report: ImportReport }> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.docx')) {
    return importDocxFile(file, settings, onProgress);
  }

  if (lower.endsWith('.odt')) {
    onProgress?.(35, 'در حال خواندن فایل ODT...');
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const contentFile = zip.file('content.xml');
    if (!contentFile) throw new Error('فایل ODT نامعتبر است.');
    const xml = await contentFile.async('string');
    const dom = new DOMParser().parseFromString(xml, 'application/xml');
    const paragraphs: JSONContent[] = [];
    const nodes = dom.querySelectorAll('p, h');
    nodes.forEach((n) => {
      const txt = normalizePersianCharacters(n.textContent || '');
      const dir = detectTextDirection(txt, 'rtl');
      if (n.localName === 'h') {
        paragraphs.push({
          type: 'heading',
          attrs: { level: 1, dir, textAlign: dir === 'rtl' ? 'right' : 'left' },
          content: txt ? [{ type: 'text', text: txt }] : [],
        });
      } else {
        paragraphs.push({
          type: 'paragraph',
          attrs: { dir, textAlign: dir === 'rtl' ? 'right' : 'left' },
          content: txt ? [{ type: 'text', text: txt }] : [],
        });
      }
    });
    const title = file.name.replace(/\.odt$/i, '');
    onProgress?.(100, 'وارد کردن تکمیل شد');
    const doc = createBlankDocument(settings, {
      title,
      content: { type: 'doc', content: paragraphs.length ? paragraphs : [{ type: 'paragraph' }] },
    });
    return {
      doc,
      report: {
        fileName: file.name,
        format: 'ODT',
        importedTitle: title,
        paragraphCount: paragraphs.length,
        tableCount: 0,
        imageCount: 0,
        detectedFonts: [],
        preserved: [`${paragraphs.length} پاراگراف و تیتر متنی`],
        warnings: ['قالب‌بندی‌های پیشرفته ODT به‌صورت ساده وارد شدند.'],
        hasHeaderFooter: false,
      },
    };
  }

  onProgress?.(40, 'در حال خواندن محتوای فایل...');
  const text = await file.text();
  const title = file.name.replace(/\.(txt|rtf|html?|md)$/i, '') || 'سند واردشده';

  let lines: string[] = [];
  let format = 'TXT';
  const warnings: string[] = [];

  if (lower.endsWith('.rtf')) {
    format = 'RTF';
    lines = stripRtfToPlainText(text).split(/\r?\n/);
    warnings.push(
      'متن و کاراکترهای فارسی RTF استخراج شدند؛ استایل‌های پیچیده RTF ممکن است ساده‌سازی شده باشند.'
    );
  } else if (lower.endsWith('.html') || lower.endsWith('.htm')) {
    format = 'HTML';
    const dom = new DOMParser().parseFromString(text, 'text/html');
    const rawBlocks = Array.from(dom.body.querySelectorAll('h1, h2, h3, p, li, div'));
    if (rawBlocks.length > 0) {
      lines = rawBlocks
        .filter(
          (el) => el.children.length === 0 || el.tagName === 'P' || el.tagName.startsWith('H')
        )
        .map((el) => normalizePersianCharacters(el.textContent?.trim() || ''))
        .filter(Boolean);
    } else {
      lines = normalizePersianCharacters(dom.body.textContent || '').split(/\r?\n/);
    }
  } else {
    lines = normalizePersianCharacters(text).split(/\r?\n/);
  }

  const contentNodes: JSONContent[] = lines.map((line) => {
    const dir = detectTextDirection(line, settings.defaultDirection);
    return {
      type: 'paragraph',
      attrs: { dir, textAlign: dir === 'rtl' ? 'right' : 'left' },
      content: line ? [{ type: 'text', text: line }] : [],
    };
  });

  onProgress?.(100, 'وارد کردن تکمیل شد');
  const fullPlain = lines.join('\n');
  const stats = computeTextStats(fullPlain);

  const doc = createBlankDocument(settings, {
    title,
    content: {
      type: 'doc',
      content: contentNodes.length > 0 ? contentNodes : [{ type: 'paragraph', content: [] }],
    },
    plainTextPreview: fullPlain.slice(0, 180),
    wordCount: stats.words,
    charCount: stats.charsWithSpaces,
  });

  return {
    doc,
    report: {
      fileName: file.name,
      format,
      importedTitle: title,
      paragraphCount: contentNodes.length,
      tableCount: 0,
      imageCount: 0,
      detectedFonts: [],
      preserved: [`${contentNodes.length} پاراگراف متنی با تشخیص خودکار جهت RTL/LTR`],
      warnings,
      hasHeaderFooter: false,
    },
  };
}
