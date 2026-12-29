import type { JSONContent } from '@tiptap/react';
import JSZip from 'jszip';
import type { DocumentRecord } from '@/types/document';
import { applyDigitMode, normalizePersianCharacters } from '@/lib/persian';

function extractTextFromJson(node: JSONContent | undefined): string {
  if (!node) return '';
  if (node.type === 'text') return node.text ?? '';
  if (node.type === 'hardBreak') return '\n';
  if (node.type === 'pageBreak') return '\n\n--- شکست صفحه ---\n\n';
  if (node.type === 'dynamicField') return String(node.attrs?.displayValue ?? '');
  if (node.type === 'mathFormula') return String(node.attrs?.formula ?? '');
  if (!Array.isArray(node.content)) return '';
  const joiner =
    node.type === 'doc' || node.type === 'bulletList' || node.type === 'orderedList' || node.type === 'table'
      ? '\n'
      : node.type === 'tableRow'
        ? '\t'
        : '';
  return node.content.map(extractTextFromJson).join(joiner);
}

export function generateTxtBlob(doc: DocumentRecord): Blob {
  const raw = extractTextFromJson(doc.content);
  const text = applyDigitMode(normalizePersianCharacters(raw), doc.digitMode);
  return new Blob(['\uFEFF' + text], { type: 'text/plain;charset=utf-8' });
}

export function generateHtmlBlob(doc: DocumentRecord, bodyHtml: string): Blob {
  const safeTitle = doc.title.replace(/[<>&"]/g, '');
  const html = `<!DOCTYPE html>
<html lang="fa" dir="${doc.defaultDirection}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle}</title>
  <style>
    body {
      font-family: '${doc.defaultPersianFont}', '${doc.defaultEnglishFont}', Tahoma, sans-serif;
      font-size: ${doc.defaultFontSize}pt;
      line-height: 1.75;
      color: #111827;
      background: ${doc.pageSetup.backgroundColor || '#ffffff'};
      max-width: 210mm;
      margin: 20mm auto;
      padding: 0 15mm;
    }
    table { border-collapse: collapse; width: 100%; margin: 12px 0; }
    th, td { border: 1px solid #94a3b8; padding: 6px 10px; }
    th { background: #e8eef7; font-weight: 700; }
    img { max-width: 100%; height: auto; }
    blockquote { border-inline-start: 3px solid #2B579A; padding-inline-start: 12px; color: #374151; }
    @media print { body { margin: 0; padding: 0; max-width: none; } }
  </style>
</head>
<body>
${bodyHtml}
</body>
</html>`;
  return new Blob([html], { type: 'text/html;charset=utf-8' });
}

function escapeRtfUnicode(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code === 0x5c || code === 0x7b || code === 0x7d) {
      out += `\\${text[i]}`;
    } else if (code === 0x0a) {
      out += '\\line ';
    } else if (code < 128) {
      out += text[i];
    } else {
      // Signed 16-bit RTF unicode escape
      const signed = code > 32767 ? code - 65536 : code;
      out += `\\u${signed}?`;
    }
  }
  return out;
}

export function generateRtfBlob(doc: DocumentRecord): Blob {
  const parts: string[] = [];
  parts.push(
    `{\\rtf1\\ansi\\ansicpg1256\\deff0\\rtldoc{\\fonttbl{\\f0\\fnil\\fcharset178 ${doc.defaultPersianFont};}{\\f1\\fnil\\fcharset0 ${doc.defaultEnglishFont};}}`
  );
  parts.push(`\\viewkind4\\uc1\\pard\\rtlpar\\qr\\f0\\fs${Math.round(doc.defaultFontSize * 2)} `);

  const walk = (nodes?: JSONContent[]) => {
    if (!nodes) return;
    for (const node of nodes) {
      if (node.type === 'pageBreak') {
        parts.push('\\page ');
      } else if (node.type === 'paragraph' || node.type === 'heading') {
        const dir = (node.attrs?.dir as 'rtl' | 'ltr') || doc.defaultDirection;
        const align =
          node.attrs?.textAlign === 'center'
            ? '\\qc'
            : node.attrs?.textAlign === 'justify'
              ? '\\qj'
              : node.attrs?.textAlign === 'left'
                ? '\\ql'
                : dir === 'rtl'
                  ? '\\qr'
                  : '\\ql';
        const isHeading = node.type === 'heading';
        const fs = isHeading ? (node.attrs?.level === 1 ? 36 : node.attrs?.level === 2 ? 30 : 26) : Math.round(doc.defaultFontSize * 2);
        parts.push(`\\pard${dir === 'rtl' ? '\\rtlpar' : '\\ltrpar'}${align}\\f0\\fs${fs} `);
        if (isHeading) parts.push('\\b ');

        for (const child of node.content ?? []) {
          if (child.type === 'text' && child.text) {
            const marks = child.marks ?? [];
            const b = marks.some((m) => m.type === 'bold');
            const i = marks.some((m) => m.type === 'italic');
            const u = marks.some((m) => m.type === 'underline');
            if (b) parts.push('\\b ');
            if (i) parts.push('\\i ');
            if (u) parts.push('\\ul ');
            parts.push(
              escapeRtfUnicode(applyDigitMode(normalizePersianCharacters(child.text), doc.digitMode))
            );
            if (u) parts.push('\\ulnone ');
            if (i) parts.push('\\i0 ');
            if (b) parts.push('\\b0 ');
          }
        }
        if (isHeading) parts.push('\\b0 ');
        parts.push('\\par\n');
      } else if (node.content) {
        walk(node.content);
      }
    }
  };

  walk(doc.content.content);
  parts.push('}');
  return new Blob([parts.join('')], { type: 'application/rtf' });
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function generateOdtBlob(doc: DocumentRecord): Promise<Blob> {
  const zip = new JSZip();
  // ODT requires mimetype uncompressed as first entry
  zip.file('mimetype', 'application/vnd.oasis.opendocument.text', { compression: 'STORE' });

  const manifestXml = `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2">
  <manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.text"/>
  <manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>
  <manifest:file-entry manifest:full-path="styles.xml" manifest:media-type="text/xml"/>
</manifest:manifest>`;
  zip.file('META-INF/manifest.xml', manifestXml);

  const stylesXml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-styles xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0" xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0" office:version="1.2">
  <office:styles>
    <style:default-style style:family="paragraph">
      <style:paragraph-properties style:writing-mode="${doc.defaultDirection === 'rtl' ? 'rl-tb' : 'lr-tb'}"/>
      <style:text-properties style:font-name="${escapeXml(doc.defaultEnglishFont)}" style:font-name-complex="${escapeXml(doc.defaultPersianFont)}" fo:font-size="${doc.defaultFontSize}pt" style:font-size-complex="${doc.defaultFontSize}pt"/>
    </style:default-style>
  </office:styles>
</office:document-styles>`;
  zip.file('styles.xml', stylesXml);

  const bodyXmlParts: string[] = [];
  const walkOdt = (nodes?: JSONContent[]) => {
    if (!nodes) return;
    for (const node of nodes) {
      if (node.type === 'paragraph' || node.type === 'heading') {
        const text = applyDigitMode(
          normalizePersianCharacters(extractTextFromJson(node)),
          doc.digitMode
        );
        if (node.type === 'heading') {
          const lvl = Number(node.attrs?.level || 1);
          bodyXmlParts.push(`<text:h text:outline-level="${lvl}">${escapeXml(text)}</text:h>`);
        } else {
          bodyXmlParts.push(`<text:p>${escapeXml(text)}</text:p>`);
        }
      } else if (node.type === 'table' && node.content) {
        bodyXmlParts.push('<table:table>');
        for (const row of node.content) {
          bodyXmlParts.push('<table:table-row>');
          for (const cell of row.content ?? []) {
            const cellText = applyDigitMode(
              normalizePersianCharacters(extractTextFromJson(cell)),
              doc.digitMode
            );
            bodyXmlParts.push(`<table:table-cell><text:p>${escapeXml(cellText)}</text:p></table:table-cell>`);
          }
          bodyXmlParts.push('</table:table-row>');
        }
        bodyXmlParts.push('</table:table>');
      } else if (node.content) {
        walkOdt(node.content);
      }
    }
  };
  walkOdt(doc.content.content);

  const contentXml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0" xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0" office:version="1.2">
  <office:body>
    <office:text>
      ${bodyXmlParts.join('\n      ')}
    </office:text>
  </office:body>
</office:document-content>`;
  zip.file('content.xml', contentXml);

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.oasis.opendocument.text',
  });
}
