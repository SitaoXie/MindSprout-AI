import type { ImageAttachment } from '../types/learning';
import { processImageFiles } from './imageInput';

export interface FileAttachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  kind: 'text' | 'pdf';
  /** Raw UTF-8 text content for text/markdown/code/LaTeX/CSV/JSON files */
  textContent?: string;
  /** Base64 data URL for binary files (e.g., PDF) passed to Gemini inlineData or OpenAI file input */
  dataUrl?: string;
  /** True when large binary data was stripped during localStorage persistence */
  storageStripped?: boolean;
}

export const MAX_FILE_ATTACHMENTS = 5;
export const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_TEXT_FILE_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_TEXT_FILE_CHARS = 180_000;

export const ACCEPTED_ATTACHMENT_EXTENSIONS =
  '.pdf,.md,.markdown,.txt,.tex,.latex,.py,.m,.js,.ts,.tsx,.jsx,.json,.csv,.tsv,.c,.cpp,.h,.java,.yaml,.yml,.xml,.html,.css,.log,.sql,.sh,.ipynb,.bib';

const TEXT_EXTENSIONS = new Set([
  'txt',
  'md',
  'markdown',
  'tex',
  'latex',
  'py',
  'm',
  'js',
  'mjs',
  'cjs',
  'ts',
  'tsx',
  'jsx',
  'json',
  'csv',
  'tsv',
  'c',
  'cc',
  'cpp',
  'h',
  'hpp',
  'java',
  'yaml',
  'yml',
  'xml',
  'html',
  'htm',
  'css',
  'log',
  'sql',
  'sh',
  'ipynb',
  'bib',
]);

export interface FormulaSnippetItem {
  label: string;
  snippet: string;
  cursorOffset?: number;
  title: string;
}

export const AGENT_FORMULA_SNIPPETS: FormulaSnippetItem[] = [
  { label: '$x$', snippet: '$  $', cursorOffset: 2, title: '行内公式' },
  { label: '$$', snippet: '\n$$\n\n$$\n', cursorOffset: 4, title: '独立公式块' },
  { label: 'H(X|Y)', snippet: '$H(X|Y)$', title: '条件熵' },
  { label: 'I(X;Y)', snippet: '$I(X;Y)$', title: '互信息' },
  { label: 'D(p‖q)', snippet: '$D(p\\|q)$', title: 'KL 散度' },
  { label: '∑', snippet: '$\\sum_{i=1}^{n} $', cursorOffset: 15, title: '求和符号' },
  { label: 'a/b', snippet: '$\\frac{}{}$', cursorOffset: 7, title: '分式' },
  { label: 'log₂', snippet: '$\\log_2 $', cursorOffset: 8, title: '以 2 为底对数' },
  { label: '∇θ', snippet: '$\\nabla_\\theta $', cursorOffset: 15, title: '参数梯度' },
  { label: '∫', snippet: '$\\int_{-\\infty}^{\\infty} $', cursorOffset: 23, title: '无穷积分' },
  { label: '|ψ⟩', snippet: '$|\\psi\\rangle = \\alpha|0\\rangle + \\beta|1\\rangle$', title: '量子叠加态' },
  { label: 'x̂ₖ|ₖ', snippet: '$\\hat{x}_{k|k}$', title: '卡尔曼后验估计' },
];

export function insertFormulaAtCursor(
  currentValue: string,
  snippet: string,
  selectionStart: number,
  selectionEnd: number,
  cursorOffset?: number,
): { nextValue: string; nextCursor: number } {
  const safeStart = Math.max(0, Math.min(selectionStart, currentValue.length));
  const safeEnd = Math.max(safeStart, Math.min(selectionEnd, currentValue.length));
  const nextValue = currentValue.slice(0, safeStart) + snippet + currentValue.slice(safeEnd);
  const offset =
    typeof cursorOffset === 'number'
      ? Math.max(0, Math.min(cursorOffset, snippet.length))
      : snippet.length;
  return {
    nextValue,
    nextCursor: safeStart + offset,
  };
}

export function classifyAttachmentFile(file: {
  name: string;
  type: string;
}): 'image' | 'pdf' | 'text' | 'unsupported' {
  const mime = (file.type || '').toLowerCase();
  const ext = (file.name.split('.').pop() || '').toLowerCase();

  if (mime.startsWith('image/')) return 'image';
  if (mime === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (
    mime.startsWith('text/') ||
    mime === 'application/json' ||
    mime === 'application/xml' ||
    mime === 'application/javascript' ||
    mime === 'application/x-tex' ||
    TEXT_EXTENSIONS.has(ext)
  ) {
    return 'text';
  }
  return 'unsupported';
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function readBlobAsText(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('读取文本附件失败。'));
    reader.readAsText(file, 'utf-8');
  });
}

function readBlobAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('读取 PDF 附件失败。'));
    reader.readAsDataURL(file);
  });
}

/**
 * Process any mixed batch of selected/dropped/pasted files into ImageAttachment[] and FileAttachment[].
 */
export async function processMixedFiles(
  files: FileList | File[],
  existingImageCount: number = 0,
  existingFileCount: number = 0,
): Promise<{
  images: ImageAttachment[];
  attachments: FileAttachment[];
  warnings: string[];
}> {
  const allFiles = Array.from(files);
  const imageFiles: File[] = [];
  const docFiles: { file: File; kind: 'pdf' | 'text' }[] = [];
  const warnings: string[] = [];

  for (const file of allFiles) {
    const kind = classifyAttachmentFile(file);
    if (kind === 'image') {
      imageFiles.push(file);
    } else if (kind === 'pdf' || kind === 'text') {
      docFiles.push({ file, kind });
    } else {
      warnings.push(`不支持的文件格式：${file.name}（支持图片、PDF、Markdown/TXT/LaTeX/代码/CSV/JSON）。`);
    }
  }

  let images: ImageAttachment[] = [];
  if (imageFiles.length > 0) {
    const imgRes = await processImageFiles(imageFiles, existingImageCount);
    images = imgRes.attachments;
    if (imgRes.warning) warnings.push(imgRes.warning);
  }

  const attachments: FileAttachment[] = [];
  if (docFiles.length > 0) {
    const remainingSlots = Math.max(0, MAX_FILE_ATTACHMENTS - existingFileCount);
    if (remainingSlots === 0) {
      warnings.push(`单次最多附加 ${MAX_FILE_ATTACHMENTS} 个文件附件，请先移除部分附件。`);
    } else {
      const selected = docFiles.slice(0, remainingSlots);
      if (docFiles.length > remainingSlots) {
        warnings.push(`单次最多附加 ${MAX_FILE_ATTACHMENTS} 个文件附件，已自动取前 ${remainingSlots} 个。`);
      }

      for (let i = 0; i < selected.length; i += 1) {
        const { file, kind } = selected[i];
        if (kind === 'pdf') {
          if (file.size > MAX_PDF_BYTES) {
            warnings.push(`PDF 附件「${file.name}」超过 10MB 上限，请拆分或压缩后再上传。`);
            continue;
          }
          const dataUrl = await readBlobAsDataUrl(file);
          attachments.push({
            id: `att-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            mimeType: file.type || 'application/pdf',
            sizeBytes: file.size,
            kind: 'pdf',
            dataUrl,
          });
        } else {
          if (file.size > MAX_TEXT_FILE_BYTES) {
            warnings.push(`文本附件「${file.name}」超过 2MB 上限，请精简后再上传。`);
            continue;
          }
          const rawText = await readBlobAsText(file);
          const trimmedText =
            rawText.length > MAX_TEXT_FILE_CHARS
              ? `${rawText.slice(0, MAX_TEXT_FILE_CHARS)}\n\n[注：文件内容较长，已截断至前 ${MAX_TEXT_FILE_CHARS.toLocaleString()} 字]`
              : rawText;
          attachments.push({
            id: `att-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
            name: file.name,
            mimeType: file.type || 'text/plain',
            sizeBytes: file.size,
            kind: 'text',
            textContent: trimmedText,
          });
        }
      }
    }
  }

  return { images, attachments, warnings };
}

/**
 * Format text & PDF attachment headers cleanly for prompt context.
 */
export function formatAttachmentsForPrompt(
  attachments: FileAttachment[] | undefined,
  options?: { maxCharsPerTextFile?: number; includeBinaryNotice?: boolean },
): string {
  if (!attachments || attachments.length === 0) return '';
  const maxChars = options?.maxCharsPerTextFile ?? MAX_TEXT_FILE_CHARS;
  const includeBinaryNotice = options?.includeBinaryNotice ?? true;

  const blocks: string[] = [];
  for (const att of attachments) {
    if (att.kind === 'text' && att.textContent) {
      const body =
        att.textContent.length > maxChars
          ? `${att.textContent.slice(0, maxChars)}\n...[已截取前 ${maxChars} 字符]`
          : att.textContent;
      blocks.push(
        `【附件文本：${att.name}（${formatFileSize(att.sizeBytes)}）】\n\`\`\`\n${body}\n\`\`\``,
      );
    } else if (att.kind === 'pdf' && includeBinaryNotice) {
      blocks.push(
        `【附带 PDF 文档：${att.name}（${formatFileSize(att.sizeBytes)}）${
          att.dataUrl ? '，已随多模态消息附送原件' : '（历史归档仅保留元信息）'
        }】`,
      );
    }
  }
  return blocks.join('\n\n');
}

export function buildDefaultMediaPrompt(imagesCount: number, attachmentsCount: number): string {
  if (imagesCount > 0 && attachmentsCount > 0) {
    return '请结合我上传的图片与附件材料进行分析、提炼核心考点，并基于此对我进行对话式追问或出题。';
  }
  if (imagesCount > 0) {
    return '请识别并分析我上传图片中的公式、题目或手写推导步骤，指出关键细节或易错点。';
  }
  return '请阅读我上传的附件材料，帮我梳理核心知识点与公式，并针对重点出一道互动检验题。';
}
