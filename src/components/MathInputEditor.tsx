import React, { useRef, useState } from 'react';
import { Eye, EyeOff, ImagePlus, Maximize2, Minimize2, X } from 'lucide-react';
import type { ImageAttachment } from '../types/learning';
import {
  extractClipboardImageFiles,
  MAX_IMAGE_ATTACHMENTS,
  processImageFiles,
} from '../utils/imageInput';
import { MarkdownMath } from './MarkdownMath';

interface MathInputEditorProps {
  value: string;
  onChange: (value: string) => void;
  images?: ImageAttachment[];
  onImagesChange?: (images: ImageAttachment[]) => void;
  placeholder?: string;
  rows?: number;
  label?: string;
  id?: string;
  defaultPreview?: boolean;
}

const MATH_SNIPPETS: { label: string; snippet: string; title: string }[] = [
  { label: '$x$', snippet: '$ $', title: '行内公式' },
  { label: '$$', snippet: '\n$$\n\n$$\n', title: '独立公式块' },
  { label: 'H(X|Y)', snippet: '$H(X|Y)$', title: '条件熵' },
  { label: 'I(X;Y)', snippet: '$I(X;Y)$', title: '互信息' },
  { label: 'D(p‖q)', snippet: '$D(p\\|q)$', title: 'KL散度' },
  { label: '∑', snippet: '$\\sum_{i=1}^n $', title: '求和符号' },
  { label: 'a/b', snippet: '$\\frac{}{}$', title: '分数' },
  { label: 'log₂', snippet: '$\\log_2 $', title: '以2为底对数' },
  { label: '∇θ', snippet: '$\\nabla_\\theta $', title: '梯度' },
  { label: '∫', snippet: '$\\int_{-\\infty}^{\\infty} $', title: '无穷积分' },
];

/**
 * Reusable Markdown + LaTeX + Handwritten Image answer editor with quick math symbol insertion,
 * clipboard Ctrl+V screenshot paste, and live KaTeX preview.
 */
export const MathInputEditor: React.FC<MathInputEditorProps> = ({
  value,
  onChange,
  images = [],
  onImagesChange,
  placeholder = '支持 Markdown 与 LaTeX 公式（如 $H(X)=-\\sum p(x)\\log_2 p(x)$），也可直接 Ctrl+V 粘贴手写推导照片...',
  rows = 5,
  label,
  id,
  defaultPreview = true,
}) => {
  const defaultHeight = Math.max(96, rows * 24 + 24);
  const [showPreview, setShowPreview] = useState(defaultPreview);
  const [editorHeight, setEditorHeight] = useState<number>(defaultHeight);
  const [imageWarning, setImageWarning] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isExpandedHeight = editorHeight >= 240;

  const handleToggleHeight = () => {
    setEditorHeight((prev) => (prev >= 240 ? defaultHeight : Math.max(280, defaultHeight + 140)));
  };

  const handleStartHeightDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startY = e.clientY;
    const startHeight = textareaRef.current?.getBoundingClientRect().height ?? editorHeight;
    const onMove = (ev: PointerEvent) => {
      const next = Math.max(88, Math.min(560, Math.round(startHeight + (ev.clientY - startY))));
      setEditorHeight(next);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const insertSnippet = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      onChange(value + snippet);
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const next = value.slice(0, start) + snippet + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + snippet.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const handleAddFiles = async (files: FileList | File[]) => {
    if (!onImagesChange) return;
    setImageWarning(null);
    const { attachments, warning } = await processImageFiles(files, images.length);
    if (warning) setImageWarning(warning);
    if (attachments.length > 0) {
      onImagesChange([...images, ...attachments].slice(0, MAX_IMAGE_ATTACHMENTS));
    }
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/80 px-3 py-1.5">
        <div className="flex flex-wrap items-center gap-1">
          {label && (
            <label htmlFor={id} className="mr-2 text-xs font-semibold text-slate-600">
              {label}
            </label>
          )}
          {MATH_SNIPPETS.map((item) => (
            <button
              key={item.label}
              type="button"
              title={item.title}
              onClick={() => insertSnippet(item.snippet)}
              className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-700 hover:border-sky-400 hover:text-sky-700 transition-colors cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          {onImagesChange && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) {
                    void handleAddFiles(e.target.files);
                  }
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title={`上传手写推导照片或截图供 AI 识别批改（也可直接 Ctrl+V 粘贴，最多 ${MAX_IMAGE_ATTACHMENTS} 张）`}
                className="inline-flex items-center gap-1 rounded border border-sky-200 bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-800 hover:bg-sky-100 transition-colors cursor-pointer"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                上传手写图{images.length > 0 ? ` (${images.length}/${MAX_IMAGE_ATTACHMENTS})` : ''}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={handleToggleHeight}
            aria-label={isExpandedHeight ? '收起答题框高度' : '拉高答题框'}
            title={isExpandedHeight ? '恢复默认答题框高度' : '一键拉高答题框，方便写长推导'}
            className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 transition-colors cursor-pointer"
          >
            {isExpandedHeight ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
            <span>{isExpandedHeight ? '收起高度' : '拉高答题框'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowPreview((v) => !v)}
            className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 transition-colors cursor-pointer"
          >
            {showPreview ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {showPreview ? '隐藏预览' : '实时公式预览'}
          </button>
        </div>
      </div>

      <div className={showPreview ? 'grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200' : ''}>
        <textarea
          ref={textareaRef}
          id={id}
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onPaste={(e) => {
            if (!onImagesChange) return;
            const pasted = extractClipboardImageFiles(e.clipboardData);
            if (pasted.length > 0) {
              e.preventDefault();
              void handleAddFiles(pasted);
            }
          }}
          placeholder={placeholder}
          style={{ height: `${editorHeight}px` }}
          className="w-full min-h-[88px] max-h-[560px] resize-y bg-white p-3 font-mono text-[13px] leading-relaxed text-slate-800 placeholder:text-slate-400 focus:outline-none"
        />
        {showPreview && (
          <div
            style={{ minHeight: `${editorHeight}px`, maxHeight: `${Math.max(280, editorHeight + 40)}px` }}
            className="overflow-y-auto bg-slate-50/40 p-3"
          >
            <div className="mb-1 text-[11px] font-medium uppercase tracking-wider text-slate-400">
              KaTeX 渲染预览
            </div>
            {value.trim() ? (
              <MarkdownMath content={value} compact />
            ) : (
              <p className="text-xs text-slate-400">
                输入公式后将在此处实时渲染，例如输入 $D(p\|q) \ge 0$
                {onImagesChange ? '；也可直接粘贴/上传草稿纸照片交给 AI 批改。' : '。'}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Bottom vertical drag-resize handle for smooth height adjustment */}
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label="上下拖拽调整答题框高度"
        data-testid="math-editor-resize-handle"
        onPointerDown={handleStartHeightDrag}
        title="按住上下拖拽调整答题框高度"
        className="flex h-2.5 w-full items-center justify-center border-t border-slate-100 bg-slate-50/70 hover:bg-sky-50/80 cursor-ns-resize select-none transition-colors group"
      >
        <span className="h-0.5 w-10 rounded-full bg-slate-300 group-hover:bg-sky-500 transition-colors" />
      </div>

      {onImagesChange && (images.length > 0 || imageWarning) && (
        <div className="border-t border-slate-200 bg-slate-50/60 px-3 py-2 space-y-1.5">
          {images.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {images.map((img) => (
                <div key={img.id} className="relative">
                  <img
                    src={img.dataUrl}
                    alt={img.name}
                    className="h-16 w-16 rounded border border-slate-200 object-cover bg-white"
                  />
                  <button
                    type="button"
                    aria-label={`移除手写图片 ${img.name}`}
                    onClick={() => {
                      setImageWarning(null);
                      onImagesChange(images.filter((item) => item.id !== img.id));
                    }}
                    className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900 text-white hover:bg-rose-600 cursor-pointer"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </div>
              ))}
              <span className="text-[11px] text-slate-500">
                已附 {images.length} 张图片，提交 AI 批改时将随文字一并发送
              </span>
            </div>
          )}
          {imageWarning && <div className="text-[11px] text-amber-800">{imageWarning}</div>}
        </div>
      )}
    </div>
  );
};
