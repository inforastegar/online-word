import { sanitizeFileName } from '@/lib/persian';

export interface SaveFileOptions {
  blob: Blob;
  suggestedName: string;
  extension: string;
  mimeType: string;
  description?: string;
}

/**
 * Saves a Blob locally using the File System Access API when supported (letting
 * the user pick exact folder & filename), with seamless fallback to standard browser download.
 */
export async function saveBlobToDisk({
  blob,
  suggestedName,
  extension,
  mimeType,
  description = 'سند ورد آنلاین',
}: SaveFileOptions): Promise<{ savedFileName: string; method: 'fs-api' | 'download' }> {
  const safeName = sanitizeFileName(suggestedName, extension);

  if (typeof window !== 'undefined' && 'showSaveFilePicker' in window) {
    try {
      const picker = (
        window as unknown as {
          showSaveFilePicker: (opts: unknown) => Promise<{
            name: string;
            createWritable: () => Promise<{
              write: (data: Blob) => Promise<void>;
              close: () => Promise<void>;
            }>;
          }>;
        }
      ).showSaveFilePicker;

      const handle = await picker({
        suggestedName: safeName,
        types: [
          {
            description,
            accept: {
              [mimeType]: [`.${extension.replace(/^\./, '')}`],
            },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return { savedFileName: handle.name || safeName, method: 'fs-api' };
    } catch (err) {
      // If user explicitly cancelled the save picker, rethrow so caller knows
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      // Otherwise fall back to standard download
    }
  }

  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = safeName;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  return { savedFileName: safeName, method: 'download' };
}
