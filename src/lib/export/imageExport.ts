import { toJpeg, toPng, toCanvas } from 'html-to-image';
import JSZip from 'jszip';
import { sanitizeFileName } from '@/lib/persian';
import { saveBlobToDisk } from '@/lib/export/fileSave';

export type ImageExportFormat = 'png' | 'jpeg' | 'webp';

export interface ImageExportOptions {
  rootElement: HTMLElement;
  baseFileName: string;
  format: ImageExportFormat;
  quality: number; // 0.5 .. 1.0
  pixelRatio: number; // 1, 2, 3 (print quality)
  pageMode: 'single' | 'all';
  pageIndex?: number; // 1-based when pageMode === 'single'
  pageHeightPx: number;
  pageWidthPx: number;
  pageGapPx?: number;
  totalPages: number;
}

async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

async function captureRootAsCanvas(rootEl: HTMLElement, pixelRatio: number): Promise<HTMLCanvasElement> {
  // Temporarily remove CSS scale transform so capture runs at exact 1:1 physical page resolution
  const prevTransform = rootEl.style.transform;
  rootEl.style.transform = 'none';
  try {
    const canvas = await toCanvas(rootEl, {
      pixelRatio,
      backgroundColor: '#ffffff',
      cacheBust: false,
      skipAutoScale: true,
    });
    return canvas;
  } finally {
    rootEl.style.transform = prevTransform;
  }
}

function slicePageFromCanvas(
  fullCanvas: HTMLCanvasElement,
  pageIdxZeroBased: number,
  pageWidthPx: number,
  pageHeightPx: number,
  pageGapPx: number,
  pixelRatio: number,
  format: ImageExportFormat,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const outCanvas = document.createElement('canvas');
    const w = Math.round(pageWidthPx * pixelRatio);
    const h = Math.round(pageHeightPx * pixelRatio);
    outCanvas.width = w;
    outCanvas.height = h;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) {
      reject(new Error('Canvas context unavailable'));
      return;
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);

    const sy = Math.round(pageIdxZeroBased * (pageHeightPx + pageGapPx) * pixelRatio);
    ctx.drawImage(fullCanvas, 0, sy, w, h, 0, 0, w, h);

    const mime =
      format === 'png'
        ? 'image/png'
        : format === 'jpeg'
          ? 'image/jpeg'
          : 'image/webp';

    outCanvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('تولید فایل تصویر ناموفق بود.'));
      },
      mime,
      format === 'png' ? undefined : quality
    );
  });
}

export async function exportDocumentAsImages(
  opts: ImageExportOptions
): Promise<{ fileCount: number; savedName: string }> {
  const {
    rootElement,
    baseFileName,
    format,
    quality,
    pixelRatio,
    pageMode,
    pageIndex = 1,
    pageHeightPx,
    pageWidthPx,
    pageGapPx = 20,
    totalPages,
  } = opts;

  const mime =
    format === 'png' ? 'image/png' : format === 'jpeg' ? 'image/jpeg' : 'image/webp';
  const safeBase = sanitizeFileName(baseFileName);

  let fullCanvas: HTMLCanvasElement;
  try {
    fullCanvas = await captureRootAsCanvas(rootElement, pixelRatio);
  } catch {
    // Fallback single-shot render
    const dataUrl =
      format === 'jpeg'
        ? await toJpeg(rootElement, { quality, pixelRatio, backgroundColor: '#ffffff' })
        : await toPng(rootElement, { pixelRatio, backgroundColor: '#ffffff' });
    const blob = await dataUrlToBlob(dataUrl);
    const res = await saveBlobToDisk({
      blob,
      suggestedName: `${safeBase}-page-001`,
      extension: format,
      mimeType: mime,
    });
    return { fileCount: 1, savedName: res.savedFileName };
  }

  if (pageMode === 'single' || totalPages <= 1) {
    const idx = Math.max(0, Math.min(totalPages - 1, pageIndex - 1));
    const blob = await slicePageFromCanvas(
      fullCanvas,
      idx,
      pageWidthPx,
      pageHeightPx,
      pageGapPx,
      pixelRatio,
      format,
      quality
    );
    const pageTag = totalPages > 1 ? `-page-${String(idx + 1).padStart(3, '0')}` : '';
    const res = await saveBlobToDisk({
      blob,
      suggestedName: `${safeBase}${pageTag}`,
      extension: format,
      mimeType: mime,
    });
    return { fileCount: 1, savedName: res.savedFileName };
  }

  // Multi-page: package cleanly into a ZIP with ordered filenames (<name>-page-001.<ext>)
  const zip = new JSZip();
  for (let i = 0; i < totalPages; i += 1) {
    const pageBlob = await slicePageFromCanvas(
      fullCanvas,
      i,
      pageWidthPx,
      pageHeightPx,
      pageGapPx,
      pixelRatio,
      format,
      quality
    );
    const fileName = `${safeBase}-page-${String(i + 1).padStart(3, '0')}.${format}`;
    zip.file(fileName, pageBlob);
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  const res = await saveBlobToDisk({
    blob: zipBlob,
    suggestedName: `${safeBase}-pages`,
    extension: 'zip',
    mimeType: 'application/zip',
    description: 'آرشیو تصاویر صفحات سند',
  });

  return { fileCount: totalPages, savedName: res.savedFileName };
}
