import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import { normalizeMarkdownMath } from '../utils/markdownMath';

interface MarkdownMathProps {
  content: string;
  className?: string;
  compact?: boolean;
  inline?: boolean;
  fontSizePx?: number;
}

/**
 * Reusable high-density Markdown + LaTeX (KaTeX) renderer.
 * Supports inline $...$, display $$...$$ (including multi-line aligned blocks), GFM tables, blockquotes, and code blocks.
 */
export const MarkdownMath: React.FC<MarkdownMathProps> = React.memo(
  ({ content, className = '', compact = false, inline = false, fontSizePx }) => {
    const normalized = normalizeMarkdownMath(content);

    const Wrapper = inline ? 'span' : 'div';
    const hasCustomSize = typeof fontSizePx === 'number' && Number.isFinite(fontSizePx);

    return (
      <Wrapper
        style={hasCustomSize ? { fontSize: `${fontSizePx}px` } : undefined}
        className={`markdown-math ${
          inline
            ? 'leading-snug'
            : compact
              ? `min-w-0 max-w-full break-words text-slate-800 ${hasCustomSize ? '' : 'text-[13.5px]'} leading-relaxed`
              : `min-w-0 max-w-full break-words text-slate-800 ${hasCustomSize ? '' : 'text-[15px]'} leading-[1.75]`
        } ${className}`}
      >
        <ReactMarkdown
          remarkPlugins={[remarkGfm, remarkMath]}
          rehypePlugins={[[rehypeKatex, { strict: false }]]}
          components={{
            h1: ({ children }) => (
              <h1 className="font-editorial text-[1.32em] font-bold text-slate-900 mt-5 mb-2.5">{children}</h1>
            ),
            h2: ({ children }) => (
              <h2 className="font-editorial text-[1.18em] font-bold text-slate-900 mt-5 mb-2">{children}</h2>
            ),
            h3: ({ children }) => (
              <h3 className="text-[1.06em] font-semibold text-slate-900 mt-4 mb-2 tracking-tight">
                {children}
              </h3>
            ),
            hr: () => <hr className="my-3.5 border-slate-200" />,
            p: ({ children }) =>
              inline ? <span className="inline">{children}</span> : <p className={compact ? 'my-1.5' : 'my-2.5'}>{children}</p>,
            ul: ({ children }) => (
              <ul className="list-disc pl-5 my-2 space-y-1.5 marker:text-slate-400">{children}</ul>
            ),
            ol: ({ children }) => (
              <ol className="list-decimal pl-5 my-2 space-y-1.5 marker:text-slate-500">{children}</ol>
            ),
            li: ({ children }) => <li className="pl-0.5">{children}</li>,
            strong: ({ children }) => <strong className="font-semibold text-slate-950">{children}</strong>,
            blockquote: ({ children }) => (
              <blockquote className="my-3 rounded-md border border-slate-200 bg-slate-50/90 px-3.5 py-2.5 text-slate-700 text-[0.95em]">
                {children}
              </blockquote>
            ),
            code: ({ className: codeClass, children, ...props }) => {
              const isBlock = Boolean(codeClass && codeClass.includes('language-'));
              if (isBlock) {
                return (
                  <code
                    className={`block overflow-x-auto rounded-md bg-slate-900 text-slate-100 p-3 text-[0.86em] font-mono my-2.5 ${codeClass ?? ''}`}
                    {...props}
                  >
                    {children}
                  </code>
                );
              }
              return (
                <code
                  className="rounded bg-slate-100 px-1.5 py-0.5 text-[0.88em] font-mono text-slate-800 border border-slate-200/70"
                  {...props}
                >
                  {children}
                </code>
              );
            },
            table: ({ children }) => (
              <div className="my-3 max-w-full overflow-x-auto rounded-md border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-left text-[0.94em]">
                  {children}
                </table>
              </div>
            ),
            thead: ({ children }) => <thead className="bg-slate-50 text-slate-700">{children}</thead>,
            th: ({ children }) => <th className="px-3 py-2 font-semibold">{children}</th>,
            td: ({ children }) => <td className="px-3 py-2 border-t border-slate-100 align-top">{children}</td>,
          }}
        >
          {normalized}
        </ReactMarkdown>
      </Wrapper>
    );
  },
);

MarkdownMath.displayName = 'MarkdownMath';
