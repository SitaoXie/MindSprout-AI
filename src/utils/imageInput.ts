import type { ImageAttachment } from '../types/learning';

export const MAX_IMAGE_ATTACHMENTS = 4;
const MAX_EDGE_PX = 1600;
const COMPRESS_THRESHOLD_BYTES = 550 * 1024;
const ALLOWED_IMAGE_MIME_PREFIX = 'image/';

/**
 * Pure parser for a base64 data URL (e.g. "data:image/png;base64,iVBOR...") used by Gemini inlineData.
 */
export function parseDataUrl(dataUrl: string): { mimeType: string; base64: string } | null {
  const match = dataUrl.match(/^data:([^;]+);base64,([\s\S]+)$/);
  if (!match) return null;
  return {
    mimeType: match[1].trim(),
    base64: match[2].trim(),
  };
}

function readFileAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('读取图片文件失败。'));
    reader.readAsDataURL(file);
  });
}

function compressImageDataUrl(dataUrl: string, mimeType: string): Promise<{ dataUrl: string; mimeType: string }> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined' || typeof document === 'undefined') {
      resolve({ dataUrl, mimeType });
      return;
    }
    const img = new Image();
    img.onload = () => {
      const { naturalWidth: w, naturalHeight: h } = img;
      const maxDim = Math.max(w, h);
      const needsResize = maxDim > MAX_EDGE_PX;
      const estimatedBytes = Math.floor((dataUrl.length * 3) / 4);
      if (!needsResize && estimatedBytes <= COMPRESS_THRESHOLD_BYTES) {
        resolve({ dataUrl, mimeType });
        return;
      }

      const scale = needsResize ? MAX_EDGE_PX / maxDim : 1;
      const targetW = Math.max(1, Math.round(w * scale));
      const targetH = Math.max(1, Math.round(h * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ dataUrl, mimeType });
        return;
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const compressed = canvas.toDataURL('image/jpeg', 0.85);
      if (compressed.length < dataUrl.length || needsResize) {
        resolve({ dataUrl: compressed, mimeType: 'image/jpeg' });
      } else {
        resolve({ dataUrl, mimeType });
      }
    };
    img.onerror = () => resolve({ dataUrl, mimeType });
    img.src = dataUrl;
  });
}

/**
 * Convert selected / dropped / pasted File objects into crisp, size-bounded ImageAttachment items.
 */
export async function processImageFiles(
  files: FileList | File[],
  existingCount: number = 0,
): Promise<{ attachments: ImageAttachment[]; warning?: string }> {
  const list = Array.from(files).filter((f) => f.type.startsWith(ALLOWED_IMAGE_MIME_PREFIX));
  if (list.length === 0) {
    return { attachments: [], warning: '仅支持 PNG、JPG、WebP、GIF 等图片格式。' };
  }

  const remainingSlots = Math.max(0, MAX_IMAGE_ATTACHMENTS - existingCount);
  if (remainingSlots === 0) {
    return {
      attachments: [],
      warning: `单次最多附加 ${MAX_IMAGE_ATTACHMENTS} 张图片，请先移除部分图片。`,
    };
  }

  const selected = list.slice(0, remainingSlots);
  const attachments: ImageAttachment[] = [];

  for (let i = 0; i < selected.length; i += 1) {
    const file = selected[i];
    const rawDataUrl = await readFileAsDataUrl(file);
    const { dataUrl, mimeType } = await compressImageDataUrl(rawDataUrl, file.type || 'image/png');
    attachments.push({
      id: `img-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      name: file.name || `粘贴图片-${i + 1}.png`,
      mimeType,
      dataUrl,
    });
  }

  const warning =
    list.length > remainingSlots
      ? `单次最多附加 ${MAX_IMAGE_ATTACHMENTS} 张图片，已自动取前 ${remainingSlots} 张。`
      : undefined;

  return { attachments, warning };
}

/**
 * Extract image files from a clipboard paste event (e.g., Ctrl+V / Cmd+V screenshot).
 */
export function extractClipboardImageFiles(clipboardData: DataTransfer | null): File[] {
  if (!clipboardData) return [];
  const files: File[] = [];
  if (clipboardData.items) {
    for (const item of Array.from(clipboardData.items)) {
      if (item.kind === 'file' && item.type.startsWith(ALLOWED_IMAGE_MIME_PREFIX)) {
        const f = item.getAsFile();
        if (f) files.push(f);
      }
    }
  }
  if (files.length === 0 && clipboardData.files) {
    for (const f of Array.from(clipboardData.files)) {
      if (f.type.startsWith(ALLOWED_IMAGE_MIME_PREFIX)) {
        files.push(f);
      }
    }
  }
  return files;
}
