import React, { useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { MarkdownMath } from './MarkdownMath';

interface MathInputEditorProps {
  value: string;
  onChange: (value: string) => void;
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
 * Reusable Markdown + LaTeX answer editor with quick math symbol insertion
 * and live KaTeX preview for derivation, calculation, and Feynman exercises.
 */
export const MathInputEditor: React.FC<MathInputEditorProps> = ({
  value,
  onChange,
  placeholder = '支持 Markdown 与 LaTeX 公式（如 $H(X)=-\\sum p(x)\\log_2 p(x)$ 或 $$...$$）...',
  rows = 5,
  label,
  id,
  defaultPreview = true,
}) => {
  const [showPreview, setShowPreview] = useState(defaultPreview);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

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

        <button
          type="button"
          onClick={() => setShowPreview((v) => !v)}
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 transition-colors cursor-pointer"
        >
          {showPreview ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          {showPreview ? '隐藏预览' : '实时公式预览'}
        </button>
      </div>

      <div className={showPreview ? 'grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200' : ''}>
        <textarea
          ref={textareaRef}
          id={id}
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full resize-y bg-white p-3 font-mono text-[13px] leading-relaxed text-slate-800 placeholder:text-slate-400 focus:outline-none"
        />
        {showPreview && (
          <div className="min-h-[110px] max-h-[280px] overflow-y-auto bg-slate-50/40 p-3">
            <div className="mb-1 text-[11px] font-medium uppercase tracking-wider text-slate-400">
              KaTeX 渲染预览
            </div>
            {value.trim() ? (
              <MarkdownMath content={value} compact />
            ) : (
              <p className="text-xs text-slate-400">输入公式后将在此处实时渲染，例如输入 $D(p\|q) \ge 0$。</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
