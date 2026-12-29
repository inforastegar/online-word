import type { JSONContent } from '@tiptap/react';
import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  Packer,
  PageBreak,
  PageNumber,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  UnderlineType,
  VerticalAlign,
  WidthType,
  type IRunOptions,
} from 'docx';
import JSZip from 'jszip';
import {
  PAPER_DIMENSIONS_MM,
  type CustomFontRecord,
  type DocumentRecord,
  type ExportCompatibilityReport,
  type HeaderFooterSlotContent,
} from '@/types/document';
import { FONT_CATALOG } from '@/lib/fonts';
import { applyDigitMode, containsPersianOrArabic, normalizePersianCharacters } from '@/lib/persian';
import { formatJalaliSlash, getTodayJalali } from '@/lib/jalali';

const MM_TO_TWIPS = 56.6929; // 1 mm = 56.6929 twips (1440 / 25.4)

function ptToHalfPoints(pt: number): number {
  return Math.round(pt * 2);
}

function parseColorHex(color?: string | null): string | undefined {
  if (!color) return undefined;
  const trimmed = color.trim();
  if (trimmed.startsWith('#')) {
    const hex = trimmed.slice(1);
    if (hex.length === 3) {
      return hex
        .split('')
        .map((c) => c + c)
        .join('')
        .toUpperCase();
    }
    if (hex.length === 6) return hex.toUpperCase();
  }
  const rgb = trimmed.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (rgb) {
    return [rgb[1], rgb[2], rgb[3]]
      .map((n) => Number(n).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
  }
  return undefined;
}

function parseFontSizePt(val?: string | null, fallback = 12): number {
  if (!val) return fallback;
  const num = parseFloat(val);
  if (Number.isNaN(num)) return fallback;
  if (val.includes('px')) return Math.round((num * 72) / 96);
  return num;
}

function dataUrlToUint8Array(dataUrl: string): { bytes: Uint8Array; type: 'png' | 'jpg' } | null {
  try {
    const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/i);
    if (!match) return null;
    const rawType = match[1].toLowerCase();
    const binary = atob(match[2]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return {
      bytes,
      type: rawType === 'png' ? 'png' : 'jpg',
    };
  } catch {
    return null;
  }
}

function collectUsedFontsFromNode(node: JSONContent | undefined, set: Set<string>): void {
  if (!node) return;
  if (Array.isArray(node.marks)) {
    for (const m of node.marks) {
      const ff = m.attrs?.fontFamily;
      if (typeof ff === 'string' && ff.trim()) {
        set.add(ff.replace(/['"]/g, '').split(',')[0].trim());
      }
    }
  }
  if (Array.isArray(node.content)) {
    for (const child of node.content) {
      collectUsedFontsFromNode(child, set);
    }
  }
}

export function analyzeDocxCompatibility(
  doc: DocumentRecord,
  customFonts: CustomFontRecord[] = []
): ExportCompatibilityReport {
  const fontSet = new Set<string>([doc.defaultPersianFont, doc.defaultEnglishFont]);
  if (doc.headerFooter.enabled) {
    fontSet.add(doc.headerFooter.header.fontFamily);
    fontSet.add(doc.headerFooter.footer.fontFamily);
  }
  collectUsedFontsFromNode(doc.content, fontSet);

  const usedFonts: ExportCompatibilityReport['usedFonts'] = [];
  const warnings: string[] = [];

  for (const family of fontSet) {
    if (!family) continue;
    const isCustom = customFonts.some((f) => f.family.toLowerCase() === family.toLowerCase());
    const catalog = FONT_CATALOG.find((f) => f.family.toLowerCase() === family.toLowerCase());
    if (isCustom) {
      usedFonts.push({
        family,
        status: 'custom-uploaded',
        embeddedInOutput: false,
        note: 'فونت آپلودشده توسط کاربر؛ نام فونت در مشخصات Complex Script ثبت می‌شود اما برای نمایش یکسان در سیستم مقصد باید نصب باشد.',
      });
      warnings.push(
        `فونت سفارشی «${family}» در سیستم مقصد باید نصب باشد تا در Microsoft Word عیناً نمایش داده شود.`
      );
    } else if (catalog?.isLocalBundled) {
      usedFonts.push({
        family,
        status: 'bundled',
        embeddedInOutput: false,
        note: `فونت محلی (${catalog.license})؛ در DOCX در هر دو بخش Latin و Complex Script تعریف می‌شود.`,
      });
      if (catalog.category === 'persian') {
        warnings.push(
          `فونت فارسی «${family}» در DOCX ثبت شده است؛ اگر در ویندوز مقصد نصب نباشد، Word از فونت فارسی جایگزین استفاده می‌کند.`
        );
      }
    } else {
      usedFonts.push({
        family,
        status: 'system-or-alias',
        embeddedInOutput: false,
        note: 'فونت کلاسیک/اداری؛ در بخش Complex Script فایل DOCX با نام اصلی ثبت می‌شود و در Word ویندوز در صورت نصب بودن عیناً نمایش می‌یابد.',
      });
    }
  }

  const preservedFeatures = [
    'متن فارسی و انگلیسی با استاندارد Unicode و کاراکترهای فارسی (ی و ک)',
    'جهت نوشتار RTL و LTR در سطح پاراگراف، متن و جداول (w:bidi / w:rtl)',
    'تعریف فونت فارسی در Complex Script (w:rFonts w:cs) و فونت انگلیسی در Latin',
    'تیترها (Heading 1-3)، پاراگراف‌ها، تراز، تورفتگی، فاصله خطوط و لیست‌ها',
    'جداول با رنگ پس‌زمینه سلول، حاشیه و جهت راست‌به‌چپ',
    'تصاویر درج‌شده در سند',
    'اندازه صفحه، جهت عمودی/افقی و حاشیه‌ها',
  ];

  if (doc.headerFooter.enabled) {
    preservedFeatures.push('سربرگ و پابرگ شامل متن، تاریخ شمسی، شماره صفحه و تعداد کل صفحات');
    if (doc.headerFooter.differentFirstPage) {
      preservedFeatures.push('تفاوت سربرگ و پابرگ صفحه اول');
    }
    if (doc.headerFooter.differentOddEven) {
      preservedFeatures.push('تفاوت سربرگ و پابرگ صفحات زوج و فرد');
    }
  }

  if (doc.pageSetup.backgroundColor && doc.pageSetup.backgroundColor.toLowerCase() !== '#ffffff') {
    warnings.push('رنگ پس‌زمینه صفحه در برخی نسخه‌های Microsoft Word هنگام چاپ به‌صورت پیش‌فرض نمایش داده نمی‌شود.');
  }

  return { usedFonts, warnings, preservedFeatures };
}

function mapAlignment(align?: string | null, dir: 'rtl' | 'ltr' = 'rtl') {
  switch (align) {
    case 'center':
      return AlignmentType.CENTER;
    case 'justify':
      return AlignmentType.JUSTIFIED;
    case 'left':
      return AlignmentType.LEFT;
    case 'right':
      return AlignmentType.RIGHT;
    default:
      return dir === 'rtl' ? AlignmentType.RIGHT : AlignmentType.LEFT;
  }
}

function buildTextRunsFromContent(
  nodes: JSONContent[] | undefined,
  doc: DocumentRecord,
  timeZone: string
): Array<TextRun | ExternalHyperlink> {
  if (!nodes) return [];
  const runs: Array<TextRun | ExternalHyperlink> = [];

  for (const child of nodes) {
    if (child.type === 'hardBreak') {
      runs.push(new TextRun({ break: 1 }));
      continue;
    }

    if (child.type === 'dynamicField') {
      const fType = child.attrs?.fieldType;
      if (fType === 'pageNumber') {
        runs.push(new TextRun({ children: [PageNumber.CURRENT] }));
      } else if (fType === 'totalPages') {
        runs.push(new TextRun({ children: [PageNumber.TOTAL_PAGES] }));
      } else {
        const val =
          child.attrs?.displayValue ||
          formatJalaliSlash(getTodayJalali(timeZone), doc.digitMode !== 'english');
        runs.push(
          new TextRun({
            text: applyDigitMode(normalizePersianCharacters(val), doc.digitMode),
            rightToLeft: doc.defaultDirection === 'rtl',
            font: {
              ascii: doc.defaultEnglishFont,
              hAnsi: doc.defaultEnglishFont,
              cs: doc.defaultPersianFont,
            },
            size: ptToHalfPoints(doc.defaultFontSize),
          })
        );
      }
      continue;
    }

    if (child.type === 'footnoteRef') {
      runs.push(
        new TextRun({
          text: `[${applyDigitMode(String(child.attrs?.number ?? 1), doc.digitMode)}]`,
          superScript: true,
          color: '2B579A',
          size: ptToHalfPoints(doc.defaultFontSize),
        })
      );
      continue;
    }

    if (child.type === 'mathFormula') {
      runs.push(
        new TextRun({
          text: String(child.attrs?.formula || ''),
          font: { ascii: 'Cambria', hAnsi: 'Cambria', cs: doc.defaultPersianFont },
          italics: true,
          size: ptToHalfPoints(doc.defaultFontSize),
        })
      );
      continue;
    }

    if (child.type === 'text' && typeof child.text === 'string') {
      const rawText = applyDigitMode(normalizePersianCharacters(child.text), doc.digitMode);
      const marks = child.marks ?? [];
      let bold = false;
      let italics = false;
      let underline = false;
      let strike = false;
      let superScript = false;
      let subScript = false;
      let color: string | undefined;
      let highlightColor: string | undefined;
      let fontFamily: string | undefined;
      let fontSizePt = doc.defaultFontSize;
      let linkHref: string | undefined;

      for (const m of marks) {
        if (m.type === 'bold') bold = true;
        if (m.type === 'italic') italics = true;
        if (m.type === 'underline') underline = true;
        if (m.type === 'strike') strike = true;
        if (m.type === 'superscript') superScript = true;
        if (m.type === 'subscript') subScript = true;
        if (m.type === 'highlight' && m.attrs?.color) {
          highlightColor = parseColorHex(m.attrs.color);
        }
        if (m.type === 'link' && m.attrs?.href) {
          linkHref = String(m.attrs.href);
        }
        if (m.type === 'textStyle') {
          if (m.attrs?.color) color = parseColorHex(m.attrs.color);
          if (m.attrs?.fontFamily) {
            fontFamily = String(m.attrs.fontFamily).replace(/['"]/g, '').split(',')[0].trim();
          }
          if (m.attrs?.fontSize) {
            fontSizePt = parseFontSizePt(String(m.attrs.fontSize), doc.defaultFontSize);
          }
          if (m.attrs?.fontWeight && Number(m.attrs.fontWeight) >= 600) {
            bold = true;
          }
        }
      }

      const isPersianText = containsPersianOrArabic(rawText);
      const csFont = fontFamily || doc.defaultPersianFont;
      const latinFont = fontFamily || doc.defaultEnglishFont;

      const runOpts: IRunOptions = {
        text: rawText,
        bold,
        italics,
        strike,
        superScript,
        subScript,
        underline: underline ? { type: UnderlineType.SINGLE } : undefined,
        color,
        shading: highlightColor
          ? { type: ShadingType.CLEAR, color: 'auto', fill: highlightColor }
          : undefined,
        size: ptToHalfPoints(fontSizePt),
        rightToLeft: isPersianText || doc.defaultDirection === 'rtl',
        font: {
          ascii: latinFont,
          hAnsi: latinFont,
          cs: csFont,
          eastAsia: csFont,
        },
      };

      const run = new TextRun(runOpts);
      if (linkHref) {
        runs.push(
          new ExternalHyperlink({
            link: linkHref,
            children: [
              new TextRun({
                ...runOpts,
                color: color || '0563C1',
                underline: { type: UnderlineType.SINGLE },
              }),
            ],
          })
        );
      } else {
        runs.push(run);
      }
    }
  }

  return runs;
}

function buildHeaderFooterParagraph(
  slot: HeaderFooterSlotContent,
  isHeader: boolean,
  doc: DocumentRecord,
  timeZone: string
): Paragraph {
  const children: Array<TextRun | ImageRun> = [];
  const fontOpt = {
    ascii: doc.defaultEnglishFont,
    hAnsi: doc.defaultEnglishFont,
    cs: slot.fontFamily || doc.defaultPersianFont,
  };
  const colorHex = parseColorHex(slot.color) || '475569';
  const sizeHp = ptToHalfPoints(slot.fontSize || 9);

  // Export imported / custom header-footer images with exact physical dimensions
  for (const hfImg of slot.images ?? []) {
    const img = dataUrlToUint8Array(hfImg.dataUrl);
    if (img) {
      children.push(
        new ImageRun({
          type: img.type,
          data: img.bytes,
          transformation: {
            width: Math.max(16, Math.round(hfImg.widthMm * 3.7795)),
            height: Math.max(10, Math.round(hfImg.heightMm * 3.7795)),
          },
        })
      );
    }
  }

  if (slot.logoDataUrl) {
    const img = dataUrlToUint8Array(slot.logoDataUrl);
    if (img) {
      const hPx = Math.round((slot.logoHeightMm || 9) * 3.78);
      children.push(
        new ImageRun({
          type: img.type,
          data: img.bytes,
          transformation: { width: hPx * 2, height: hPx },
        })
      );
      children.push(new TextRun({ text: '   ' }));
    }
  }

  const pushText = (txt: string) => {
    if (!txt) return;
    children.push(
      new TextRun({
        text: applyDigitMode(normalizePersianCharacters(txt), doc.digitMode),
        font: fontOpt,
        size: sizeHp,
        color: colorHex,
        rightToLeft: slot.direction === 'rtl',
      })
    );
  };

  if (slot.rightText.trim()) pushText(slot.rightText.trim());
  if (slot.centerText.trim()) {
    if (children.length > 0) pushText('   |   ');
    pushText(slot.centerText.trim());
  }
  if (slot.leftText.trim()) {
    if (children.length > 0) pushText('   |   ');
    pushText(slot.leftText.trim());
  }

  if (slot.showJalaliDate) {
    const dStr =
      slot.jalaliDateValue?.trim() ||
      formatJalaliSlash(getTodayJalali(timeZone), doc.digitMode !== 'english');
    if (children.length > 0) pushText('   |   ');
    pushText(dStr);
  }

  if (slot.showPageNumber) {
    if (children.length > 0) pushText('   |   ');
    pushText('صفحه ');
    children.push(
      new TextRun({
        children: [PageNumber.CURRENT],
        font: fontOpt,
        size: sizeHp,
        color: colorHex,
      })
    );
    if (slot.showTotalPages) {
      pushText(' از ');
      children.push(
        new TextRun({
          children: [PageNumber.TOTAL_PAGES],
          font: fontOpt,
          size: sizeHp,
          color: colorHex,
        })
      );
    }
  }

  const borderColor = parseColorHex(slot.dividerColor) || 'CBD5E1';
  return new Paragraph({
    bidirectional: slot.direction === 'rtl',
    alignment: AlignmentType.CENTER,
    border: slot.showDivider
      ? isHeader
        ? { bottom: { style: BorderStyle.SINGLE, size: 6, color: borderColor } }
        : { top: { style: BorderStyle.SINGLE, size: 6, color: borderColor } }
      : undefined,
    children,
  });
}

function convertNodesToDocxBlocks(
  nodes: JSONContent[] | undefined,
  doc: DocumentRecord,
  timeZone: string,
  listContext?: { type: 'bullet' | 'ordered'; level: number }
): Array<Paragraph | Table> {
  if (!nodes) return [];
  const blocks: Array<Paragraph | Table> = [];

  for (const node of nodes) {
    if (node.type === 'pageBreak') {
      blocks.push(new Paragraph({ children: [new PageBreak()] }));
      continue;
    }

    if (node.type === 'sectionBreak') {
      blocks.push(
        new Paragraph({
          border: { bottom: { style: BorderStyle.DASHED, size: 4, color: 'CBD5E1' } },
          children: [],
        })
      );
      continue;
    }

    if (node.type === 'horizontalRule') {
      blocks.push(
        new Paragraph({
          border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' } },
          children: [],
        })
      );
      continue;
    }

    if (node.type === 'image' && typeof node.attrs?.src === 'string') {
      const imgData = dataUrlToUint8Array(node.attrs.src);
      if (imgData) {
        const exactW = Number(node.attrs.widthPx || 0);
        const exactH = Number(node.attrs.heightPx || 0);
        const widthPct = parseInt(String(node.attrs.width || '65'), 10) || 65;
        const pxWidth = exactW > 0 ? Math.min(640, exactW) : Math.round((540 * Math.min(100, Math.max(15, widthPct))) / 100);
        const pxHeight = exactH > 0 ? Math.round((exactH / (exactW || pxWidth)) * pxWidth) : Math.round(pxWidth * 0.65);
        blocks.push(
          new Paragraph({
            alignment: mapAlignment(node.attrs.align, doc.defaultDirection),
            children: [
              new ImageRun({
                type: imgData.type,
                data: imgData.bytes,
                transformation: { width: pxWidth, height: pxHeight },
              }),
            ],
          })
        );
      }
      continue;
    }

    if (node.type === 'table' && Array.isArray(node.content)) {
      const rows = node.content
        .filter((r) => r.type === 'tableRow')
        .map((rowNode) => {
          const cells = (rowNode.content ?? [])
            .filter((c) => c.type === 'tableCell' || c.type === 'tableHeader')
            .map((cellNode) => {
              const fillHex = parseColorHex(cellNode.attrs?.backgroundColor);
              const cellBlocks = convertNodesToDocxBlocks(cellNode.content, doc, timeZone);
              const vAlign =
                cellNode.attrs?.verticalAlign === 'middle'
                  ? VerticalAlign.CENTER
                  : cellNode.attrs?.verticalAlign === 'bottom'
                    ? VerticalAlign.BOTTOM
                    : VerticalAlign.TOP;

              return new TableCell({
                columnSpan: Number(cellNode.attrs?.colspan || 1),
                rowSpan: Number(cellNode.attrs?.rowspan || 1),
                verticalAlign: vAlign,
                shading: fillHex
                  ? { type: ShadingType.CLEAR, color: 'auto', fill: fillHex }
                  : undefined,
                margins: { top: 80, bottom: 80, left: 110, right: 110 },
                children: cellBlocks.length > 0 ? cellBlocks : [new Paragraph({ children: [] })],
              });
            });
          return new TableRow({ children: cells });
        });

      if (rows.length > 0) {
        blocks.push(
          new Table({
            visuallyRightToLeft: doc.defaultDirection === 'rtl',
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.SINGLE, size: 4, color: '94A3B8' },
              bottom: { style: BorderStyle.SINGLE, size: 4, color: '94A3B8' },
              left: { style: BorderStyle.SINGLE, size: 4, color: '94A3B8' },
              right: { style: BorderStyle.SINGLE, size: 4, color: '94A3B8' },
              insideHorizontal: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
              insideVertical: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
            },
            rows,
          })
        );
      }
      continue;
    }

    if (node.type === 'bulletList' || node.type === 'orderedList') {
      const nextLevel = listContext ? Math.min(2, listContext.level + 1) : 0;
      const listType = node.type === 'bulletList' ? 'bullet' : 'ordered';
      for (const item of node.content ?? []) {
        if (item.type === 'listItem') {
          blocks.push(
            ...convertNodesToDocxBlocks(item.content, doc, timeZone, {
              type: listType,
              level: nextLevel,
            })
          );
        }
      }
      continue;
    }

    if (node.type === 'blockquote' || node.type === 'textBox') {
      const inner = convertNodesToDocxBlocks(node.content, doc, timeZone);
      blocks.push(...inner);
      continue;
    }

    if (node.type === 'tableOfContents') {
      const items = Array.isArray(node.attrs?.items)
        ? (node.attrs.items as Array<{ level: number; text: string }>)
        : [];
      blocks.push(
        new Paragraph({
          bidirectional: true,
          heading: HeadingLevel.HEADING_2,
          children: [
            new TextRun({
              text: 'فهرست مطالب',
              bold: true,
              rightToLeft: true,
              font: { ascii: doc.defaultEnglishFont, hAnsi: doc.defaultEnglishFont, cs: doc.defaultPersianFont },
            }),
          ],
        })
      );
      for (const [idx, item] of items.entries()) {
        blocks.push(
          new Paragraph({
            bidirectional: true,
            indent: { right: (item.level - 1) * 320 },
            children: [
              new TextRun({
                text: `${applyDigitMode(String(idx + 1), doc.digitMode)}. ${item.text}`,
                rightToLeft: true,
                font: { ascii: doc.defaultEnglishFont, hAnsi: doc.defaultEnglishFont, cs: doc.defaultPersianFont },
                size: ptToHalfPoints(11),
              }),
            ],
          })
        );
      }
      continue;
    }

    if (node.type === 'shapeBlock') {
      const label = String(node.attrs?.label || '');
      if (label) {
        blocks.push(
          new Paragraph({
            bidirectional: doc.defaultDirection === 'rtl',
            alignment: AlignmentType.CENTER,
            border: {
              top: { style: BorderStyle.SINGLE, size: 6, color: '2B579A' },
              bottom: { style: BorderStyle.SINGLE, size: 6, color: '2B579A' },
              left: { style: BorderStyle.SINGLE, size: 6, color: '2B579A' },
              right: { style: BorderStyle.SINGLE, size: 6, color: '2B579A' },
            },
            children: [new TextRun({ text: label, rightToLeft: doc.defaultDirection === 'rtl' })],
          })
        );
      }
      continue;
    }

    if (node.type === 'paragraph' || node.type === 'heading') {
      const dir = (node.attrs?.dir as 'rtl' | 'ltr') || doc.defaultDirection;
      const isHeading = node.type === 'heading';
      const level = Number(node.attrs?.level || 1);
      const headingMap: Record<number, (typeof HeadingLevel)[keyof typeof HeadingLevel]> = {
        1: HeadingLevel.HEADING_1,
        2: HeadingLevel.HEADING_2,
        3: HeadingLevel.HEADING_3,
      };

      const lineHeightNum = parseFloat(String(node.attrs?.lineHeight || '1.6'));
      const spaceBeforePt = parseFloat(String(node.attrs?.spaceBefore || (isHeading ? '10' : '0')));
      const spaceAfterPt = parseFloat(String(node.attrs?.spaceAfter || (isHeading ? '6' : '6')));
      const indentLvl = Number(node.attrs?.indentLevel || 0);
      const shadingHex = parseColorHex(node.attrs?.shading);

      const runs = buildTextRunsFromContent(node.content, doc, timeZone);

      blocks.push(
        new Paragraph({
          bidirectional: dir === 'rtl',
          alignment: mapAlignment(node.attrs?.textAlign, dir),
          heading: isHeading ? headingMap[level] ?? HeadingLevel.HEADING_1 : undefined,
          bullet: listContext?.type === 'bullet' ? { level: listContext.level } : undefined,
          numbering:
            listContext?.type === 'ordered'
              ? { reference: 'word-online-numbering', level: listContext.level }
              : undefined,
          spacing: {
            before: Math.round(spaceBeforePt * 20),
            after: Math.round(spaceAfterPt * 20),
            line: Math.round((Number.isNaN(lineHeightNum) ? 1.6 : lineHeightNum) * 240),
          },
          indent: indentLvl
            ? dir === 'rtl'
              ? { right: indentLvl * 360 }
              : { left: indentLvl * 360 }
            : undefined,
          shading: shadingHex
            ? { type: ShadingType.CLEAR, color: 'auto', fill: shadingHex }
            : undefined,
          children: runs,
        })
      );
    }
  }

  return blocks;
}

/**
 * Post-processes the generated OOXML zip to guarantee proper Complex Script font
 * sizes (<w:szCs>) and default RTL font attributes for Microsoft Word on Windows.
 */
async function postProcessDocxComplexScript(
  blob: Blob,
  persianFont: string,
  englishFont: string
): Promise<Blob> {
  try {
    const zip = await JSZip.loadAsync(blob);
    const docXmlFile = zip.file('word/document.xml');
    if (docXmlFile) {
      let xml = await docXmlFile.async('string');
      // Ensure every <w:sz w:val="X"/> also has matching <w:szCs w:val="X"/>
      xml = xml.replace(/<w:sz w:val="(\d+)"\/>(?!<w:szCs)/g, '<w:sz w:val="$1"/><w:szCs w:val="$1"/>');
      // Ensure every <w:b/> also has <w:bCs/>
      xml = xml.replace(/<w:b\/>(?!<w:bCs)/g, '<w:b/><w:bCs/>');
      // Ensure every <w:i/> also has <w:iCs/>
      xml = xml.replace(/<w:i\/>(?!<w:iCs)/g, '<w:i/><w:iCs/>');
      zip.file('word/document.xml', xml);
    }

    const stylesFile = zip.file('word/styles.xml');
    if (stylesFile) {
      let stylesXml = await stylesFile.async('string');
      if (!stylesXml.includes('w:cs="')) {
        stylesXml = stylesXml.replace(
          /<w:rPrDefault><w:rPr>/,
          `<w:rPrDefault><w:rPr><w:rFonts w:ascii="${englishFont}" w:hAnsi="${englishFont}" w:cs="${persianFont}" w:eastAsia="${persianFont}"/>`
        );
        zip.file('word/styles.xml', stylesXml);
      }
    }

    return await zip.generateAsync({
      type: 'blob',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
  } catch {
    return blob;
  }
}

export async function generateDocxBlob(
  doc: DocumentRecord,
  timeZone: string = 'Asia/Tehran'
): Promise<Blob> {
  const basePaper = PAPER_DIMENSIONS_MM[doc.pageSetup.paperSize] ?? PAPER_DIMENSIONS_MM.A4;
  const isLandscape = doc.pageSetup.orientation === 'landscape';
  const widthTwips = Math.round((isLandscape ? basePaper.height : basePaper.width) * MM_TO_TWIPS);
  const heightTwips = Math.round((isLandscape ? basePaper.width : basePaper.height) * MM_TO_TWIPS);

  const bodyBlocks = convertNodesToDocxBlocks(doc.content.content, doc, timeZone);

  // Append footnotes section if present
  if (doc.footnotes.length > 0) {
    bodyBlocks.push(
      new Paragraph({
        bidirectional: true,
        border: { top: { style: BorderStyle.SINGLE, size: 6, color: '94A3B8' } },
        spacing: { before: 300, after: 100 },
        children: [
          new TextRun({
            text: 'پاورقی‌ها:',
            bold: true,
            size: ptToHalfPoints(10),
            rightToLeft: true,
            font: { ascii: doc.defaultEnglishFont, hAnsi: doc.defaultEnglishFont, cs: doc.defaultPersianFont },
          }),
        ],
      })
    );
    for (const fn of doc.footnotes) {
      bodyBlocks.push(
        new Paragraph({
          bidirectional: true,
          spacing: { after: 60 },
          children: [
            new TextRun({
              text: `[${applyDigitMode(String(fn.number), doc.digitMode)}] ${normalizePersianCharacters(fn.text)}`,
              size: ptToHalfPoints(9.5),
              rightToLeft: true,
              font: { ascii: doc.defaultEnglishFont, hAnsi: doc.defaultEnglishFont, cs: doc.defaultPersianFont },
            }),
          ],
        })
      );
    }
  }

  const headersObj: Record<string, Header> = {};
  const footersObj: Record<string, Footer> = {};

  if (doc.headerFooter.enabled) {
    headersObj.default = new Header({
      children: [buildHeaderFooterParagraph(doc.headerFooter.header, true, doc, timeZone)],
    });
    footersObj.default = new Footer({
      children: [buildHeaderFooterParagraph(doc.headerFooter.footer, false, doc, timeZone)],
    });
    if (doc.headerFooter.differentFirstPage) {
      headersObj.first = new Header({
        children: [
          buildHeaderFooterParagraph(
            doc.headerFooter.firstPageHeader ?? doc.headerFooter.header,
            true,
            doc,
            timeZone
          ),
        ],
      });
      footersObj.first = new Footer({
        children: [
          buildHeaderFooterParagraph(
            doc.headerFooter.firstPageFooter ?? doc.headerFooter.footer,
            false,
            doc,
            timeZone
          ),
        ],
      });
    }
    if (doc.headerFooter.differentOddEven) {
      headersObj.even = new Header({
        children: [
          buildHeaderFooterParagraph(
            doc.headerFooter.evenPageHeader ?? doc.headerFooter.header,
            true,
            doc,
            timeZone
          ),
        ],
      });
      footersObj.even = new Footer({
        children: [
          buildHeaderFooterParagraph(
            doc.headerFooter.evenPageFooter ?? doc.headerFooter.footer,
            false,
            doc,
            timeZone
          ),
        ],
      });
    }
  }

  const wordDoc = new Document({
    title: doc.title,
    creator: 'ورد آنلاین',
    evenAndOddHeaderAndFooters: doc.headerFooter.enabled && doc.headerFooter.differentOddEven,
    styles: {
      default: {
        document: {
          run: {
            font: {
              ascii: doc.defaultEnglishFont,
              hAnsi: doc.defaultEnglishFont,
              cs: doc.defaultPersianFont,
              eastAsia: doc.defaultPersianFont,
            },
            size: ptToHalfPoints(doc.defaultFontSize),
            rightToLeft: doc.defaultDirection === 'rtl',
          },
          paragraph: {
            spacing: { after: 120, line: 380 },
          },
        },
      },
    },
    numbering: {
      config: [
        {
          reference: 'word-online-numbering',
          levels: [
            {
              level: 0,
              format: LevelFormat.DECIMAL,
              text: '%1.',
              alignment: AlignmentType.RIGHT,
            },
            {
              level: 1,
              format: LevelFormat.DECIMAL,
              text: '%1.%2.',
              alignment: AlignmentType.RIGHT,
            },
            {
              level: 2,
              format: LevelFormat.LOWER_LETTER,
              text: '%3)',
              alignment: AlignmentType.RIGHT,
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          titlePage: doc.headerFooter.enabled && doc.headerFooter.differentFirstPage,
          page: {
            size: {
              width: widthTwips,
              height: heightTwips,
              orientation: isLandscape ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT,
            },
            margin: {
              top: Math.round(doc.pageSetup.margins.top * MM_TO_TWIPS),
              bottom: Math.round(doc.pageSetup.margins.bottom * MM_TO_TWIPS),
              right: Math.round(doc.pageSetup.margins.right * MM_TO_TWIPS),
              left: Math.round(doc.pageSetup.margins.left * MM_TO_TWIPS),
              header: Math.round(doc.pageSetup.headerDistance * MM_TO_TWIPS),
              footer: Math.round(doc.pageSetup.footerDistance * MM_TO_TWIPS),
            },
          },
          column:
            doc.pageSetup.columns > 1
              ? { count: doc.pageSetup.columns, space: 480 }
              : undefined,
        },
        headers: doc.headerFooter.enabled ? headersObj : undefined,
        footers: doc.headerFooter.enabled ? footersObj : undefined,
        children:
          bodyBlocks.length > 0
            ? bodyBlocks
            : [new Paragraph({ bidirectional: doc.defaultDirection === 'rtl', children: [] })],
      },
    ],
  });

  const rawBlob = await Packer.toBlob(wordDoc);
  return postProcessDocxComplexScript(rawBlob, doc.defaultPersianFont, doc.defaultEnglishFont);
}
