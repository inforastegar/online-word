import type { JSONContent } from '@tiptap/react';
import JSZip from 'jszip';
import {
  DEFAULT_HEADER_FOOTER,
  DEFAULT_PAGE_SETUP,
  type AppSettings,
  type DocumentRecord,
  type ImportReport,
} from '@/types/document';
import { createBlankDocument } from '@/lib/storage';
import { computeTextStats, detectTextDirection, normalizePersianCharacters } from '@/lib/persian';

const TWIPS_PER_MM = 56.6929;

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

function getAttr(el: Element | null, localName: string): string | null {
  if (!el) return null;
  for (let i = 0; i < el.attributes.length; i += 1) {
    const a = el.attributes[i];
    if (a.localName === localName || a.name === localName) return a.value;
  }
  return null;
}

function parseDocxParagraph(
  pEl: Element,
  relMediaMap: Map<string, string>,
  detectedFonts: Set<string>
): JSONContent[] {
  const results: JSONContent[] = [];
  const pPr = getChildByLocalName(pEl, 'pPr');
  const pStyle = getAttr(getChildByLocalName(pPr, 'pStyle'), 'val') ?? '';
  const bidiEl = getChildByLocalName(pPr, 'bidi');
  const jcVal = getAttr(getChildByLocalName(pPr, 'jc'), 'val');

  let textAlign: string | undefined;
  if (jcVal === 'center') textAlign = 'center';
  else if (jcVal === 'both' || jcVal === 'distribute') textAlign = 'justify';
  else if (jcVal === 'left' || jcVal === 'start') textAlign = 'left';
  else if (jcVal === 'right' || jcVal === 'end') textAlign = 'right';

  let headingLevel: number | null = null;
  const headingMatch = pStyle.match(/Heading([1-3])/i);
  if (headingMatch) headingLevel = Number(headingMatch[1]);
  else if (/^Title$/i.test(pStyle)) headingLevel = 1;

  const inlineNodes: JSONContent[] = [];
  let hasPageBreak = false;
  let paragraphTextAcc = '';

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
      marks.push({ type: 'highlight', attrs: { color: highlightVal === 'yellow' ? '#fef08a' : highlightVal } });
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

    const szVal = getAttr(getChildByLocalName(rPr, 'szCs'), 'val') || getAttr(getChildByLocalName(rPr, 'sz'), 'val');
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
          paragraphTextAcc += txt;
          inlineNodes.push({
            type: 'text',
            text: txt,
            ...(marks.length > 0 ? { marks } : {}),
          });
        }
      } else if (ch.localName === 'tab') {
        inlineNodes.push({ type: 'text', text: '    ' });
      } else if (ch.localName === 'br') {
        const brType = getAttr(ch, 'type');
        if (brType === 'page') hasPageBreak = true;
        else inlineNodes.push({ type: 'hardBreak' });
      } else if (ch.localName === 'drawing' || ch.localName === 'pict') {
        // Extract embedded image via blip r:embed
        const blips = ch.getElementsByTagName('*');
        for (let b = 0; b < blips.length; b += 1) {
          const item = blips[b];
          if (item.localName === 'blip' || item.localName === 'imagedata') {
            const rId = getAttr(item, 'embed') || getAttr(item, 'id');
            if (rId && relMediaMap.has(rId)) {
              results.push({
                type: 'image',
                attrs: {
                  src: relMediaMap.get(rId),
                  width: '65%',
                  align: 'center',
                },
              });
            }
          }
        }
      }
    }
  };

  for (let i = 0; i < pEl.children.length; i += 1) {
    const ch = pEl.children[i];
    if (ch.localName === 'r') {
      processRun(ch);
    } else if (ch.localName === 'hyperlink') {
      const rId = getAttr(ch, 'id');
      const href = (rId && relMediaMap.get(`link:${rId}`)) || '#';
      for (const r of getChildrenByLocalName(ch, 'r')) {
        processRun(r, href);
      }
    }
  }

  const detectedDir = bidiEl
    ? getAttr(bidiEl, 'val') === '0'
      ? 'ltr'
      : 'rtl'
    : detectTextDirection(paragraphTextAcc, 'rtl');

  const blockAttrs: Record<string, unknown> = {
    dir: detectedDir,
    textAlign: textAlign ?? (detectedDir === 'rtl' ? 'right' : 'left'),
  };

  if (headingLevel) {
    results.unshift({
      type: 'heading',
      attrs: { ...blockAttrs, level: headingLevel },
      content: inlineNodes,
    });
  } else if (inlineNodes.length > 0 || results.length === 0) {
    results.unshift({
      type: 'paragraph',
      attrs: blockAttrs,
      content: inlineNodes,
    });
  }

  if (hasPageBreak) {
    results.push({ type: 'pageBreak' });
  }

  return results;
}

function uint8ToDataUrl(bytes: Uint8Array, fileName: string): string {
  const lower = fileName.toLowerCase();
  const mime = lower.endsWith('.png')
    ? 'image/png'
    : lower.endsWith('.gif')
      ? 'image/gif'
      : lower.endsWith('.webp')
        ? 'image/webp'
        : 'image/jpeg';
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return `data:${mime};base64,${btoa(bin)}`;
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

  onProgress?.(30, 'در حال استخراج تصاویر و روابط سند...');
  const relMediaMap = new Map<string, string>();
  const relsFile = zip.file('word/_rels/document.xml.rels');
  let imageCount = 0;
  if (relsFile) {
    const relsXml = await relsFile.async('string');
    const relsDoc = new DOMParser().parseFromString(relsXml, 'application/xml');
    const relEls = relsDoc.getElementsByTagName('Relationship');
    for (let i = 0; i < relEls.length; i += 1) {
      const rel = relEls[i];
      const id = rel.getAttribute('Id');
      const target = rel.getAttribute('Target');
      const type = rel.getAttribute('Type') ?? '';
      if (!id || !target) continue;
      if (type.includes('/hyperlink')) {
        relMediaMap.set(`link:${id}`, target);
      } else if (type.includes('/image')) {
        const mediaPath = target.startsWith('word/') ? target : `word/${target.replace(/^\/+/, '')}`;
        const mediaFile = zip.file(mediaPath);
        if (mediaFile) {
          const bytes = await mediaFile.async('uint8array');
          relMediaMap.set(id, uint8ToDataUrl(bytes, mediaPath));
          imageCount += 1;
        }
      }
    }
  }

  onProgress?.(55, 'در حال تحلیل پاراگراف‌ها، فونت‌ها و جداول...');
  const docXml = await docXmlFile.async('string');
  const xmlDoc = new DOMParser().parseFromString(docXml, 'application/xml');
  const body = xmlDoc.getElementsByTagNameNS('*', 'body')[0];
  if (!body) {
    throw new Error('محتوای بدنه سند DOCX قابل خواندن نیست.');
  }

  const detectedFonts = new Set<string>();
  const blocks: JSONContent[] = [];
  let paragraphCount = 0;
  let tableCount = 0;
  const warnings: string[] = [];

  for (let i = 0; i < body.children.length; i += 1) {
    const el = body.children[i];
    if (el.localName === 'p') {
      const parsed = parseDocxParagraph(el, relMediaMap, detectedFonts);
      blocks.push(...parsed);
      paragraphCount += 1;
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
            cellParagraphs.push(...parseDocxParagraph(p, relMediaMap, detectedFonts));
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
  }

  onProgress?.(80, 'در حال خواندن حاشیه‌ها، سربرگ و پابرگ...');
  const pageSetup = structuredClone(DEFAULT_PAGE_SETUP);
  const sectPr = getChildByLocalName(body, 'sectPr');
  if (sectPr) {
    const pgSz = getChildByLocalName(sectPr, 'pgSz');
    if (pgSz) {
      const orient = getAttr(pgSz, 'orient');
      if (orient === 'landscape') pageSetup.orientation = 'landscape';
    }
    const pgMar = getChildByLocalName(sectPr, 'pgMar');
    if (pgMar) {
      const parseMm = (attrName: string, fb: number) => {
        const v = Number(getAttr(pgMar, attrName));
        return !Number.isNaN(v) && v > 0 ? Math.round((v / TWIPS_PER_MM) * 10) / 10 : fb;
      };
      pageSetup.margins = {
        top: parseMm('top', pageSetup.margins.top),
        bottom: parseMm('bottom', pageSetup.margins.bottom),
        right: parseMm('right', pageSetup.margins.right),
        left: parseMm('left', pageSetup.margins.left),
      };
    }
  }

  // Extract first available header & footer text
  const headerFooter = structuredClone(DEFAULT_HEADER_FOOTER);
  let hasHeaderFooter = false;
  const extractXmlPlainText = async (path: string): Promise<string> => {
    const f = zip.file(path);
    if (!f) return '';
    const str = await f.async('string');
    const dom = new DOMParser().parseFromString(str, 'application/xml');
    const tNodes = dom.getElementsByTagNameNS('*', 't');
    let out = '';
    for (let i = 0; i < tNodes.length; i += 1) {
      out += tNodes[i].textContent || '';
    }
    return normalizePersianCharacters(out.trim());
  };

  const headerText = (await extractXmlPlainText('word/header1.xml')) || (await extractXmlPlainText('word/header2.xml'));
  const footerText = (await extractXmlPlainText('word/footer1.xml')) || (await extractXmlPlainText('word/footer2.xml'));
  if (headerText || footerText) {
    hasHeaderFooter = true;
    headerFooter.enabled = true;
    if (headerText) headerFooter.header.centerText = headerText;
    if (footerText) headerFooter.footer.centerText = footerText;
  }

  // Check for unsupported advanced OOXML features to inform user honestly
  if (zip.file('word/charts/chart1.xml')) {
    warnings.push('نمودارهای پیشرفته (Word Charts) به‌صورت مستقیم وارد نشدند.');
  }
  if (zip.file('word/comments.xml')) {
    warnings.push('دیدگاه‌های Word در نسخه فعلی واردساز به‌صورت خودکار منتقل نمی‌شوند.');
  }

  onProgress?.(100, 'وارد کردن سند تکمیل شد');
  const title = file.name.replace(/\.docx$/i, '') || 'سند واردشده';
  const plain = blocks
    .map((b) => JSON.stringify(b))
    .join(' ')
    .replace(/[{}"[\]:,]/g, ' ');
  const stats = computeTextStats(plain);

  const doc = createBlankDocument(settings, {
    title,
    content: {
      type: 'doc',
      content: blocks.length > 0 ? blocks : [{ type: 'paragraph', content: [] }],
    },
    plainTextPreview: blocks
      .filter((b) => b.type === 'paragraph' || b.type === 'heading')
      .slice(0, 3)
      .map((b) => (b.content ?? []).map((c) => c.text ?? '').join(''))
      .join(' ')
      .slice(0, 180),
    pageSetup,
    headerFooter,
    wordCount: stats.words,
    charCount: stats.charsWithSpaces,
  });

  const preserved = [
    `${paragraphCount} پاراگراف و تیتر با حفظ جهت RTL/LTR`,
    ...(tableCount > 0 ? [`${tableCount} جدول`] : []),
    ...(imageCount > 0 ? [`${imageCount} تصویر داخلی`] : []),
    ...(hasHeaderFooter ? ['محتوای سربرگ و پابرگ'] : []),
    'تنظیمات حاشیه و جهت صفحه',
  ];

  const report: ImportReport = {
    fileName: file.name,
    format: 'DOCX',
    importedTitle: title,
    paragraphCount,
    tableCount,
    imageCount,
    detectedFonts: Array.from(detectedFonts),
    preserved,
    warnings,
    hasHeaderFooter,
  };

  return { doc, report };
}

function stripRtfToPlainText(rtf: string): string {
  // Decode \uXXXX? unicode sequences first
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
    warnings.push('متن و کاراکترهای فارسی RTF استخراج شدند؛ استایل‌های پیچیده RTF ممکن است ساده‌سازی شده باشند.');
  } else if (lower.endsWith('.html') || lower.endsWith('.htm')) {
    format = 'HTML';
    const dom = new DOMParser().parseFromString(text, 'text/html');
    const rawBlocks = Array.from(dom.body.querySelectorAll('h1, h2, h3, p, li, div'));
    if (rawBlocks.length > 0) {
      lines = rawBlocks
        .filter((el) => el.children.length === 0 || el.tagName === 'P' || el.tagName.startsWith('H'))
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
