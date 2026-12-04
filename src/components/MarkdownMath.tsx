import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';

interface MarkdownMathProps {
  content: string;
  className?: string;
  compact?: boolean;
  inline?: boolean;
}

/**
 * Reusable high-density Markdown + LaTeX (KaTeX) renderer.
 * Supports inline $...$, display $$...$$, GFM tables, blockquotes, and code blocks.
 */
export const MarkdownMath: React.FC<MarkdownMathProps> = React.memo(
  ({ content, className = '', compact = false, inline = false }) => {
    const normalized = content
      .replace(/\\\[([\s\S]*?)\\\]/g, (_, expr: string) => `\n\n$$\n${expr.trim()}\n$$\n\n`)
      .replace(/\\\(([\s\S]*?)\\\)/g, (_, expr: string) => `$${expr}$`)
      .replace(/^([ \t]*)\$\$([^\n]+?)\$\$[ \t]*$/gm, (match, indent: string, expr: string) => {
        const trimmed = expr.trim();
        if (!trimmed) return match;
        return `\n${indent}$$\n${indent}${trimmed}\n${indent}$$\n`;
      })
      .replace(/\$\$([^\n]+?)\$\$/g, (match, expr: string) => {
        const trimmed = expr.trim();
        if (!trimmed) return match;
        return `\n\n$$\n${trimmed}\n$$\n\n`;
      });

    const Wrapper = inline ? 'span' : 'div';

    return (
      <Wrapper
        className={`markdown-math ${
          inline ? 'leading-snug' : compact ? 'text-slate-800 text-[13.5px] leading-relaxed' : 'text-slate-800 text-[15px] leading-[1.75]'
        } ${className}`}
      >
        <ReactMarkdown
          remarkPlugins={[remarkGfm, remarkMath]}
          rehypePlugins={[rehypeKatex]}
          components={{
            h1: ({ children }) => (
              <h1 className="font-editorial text-xl font-bold text-slate-900 mt-5 mb-2.5">{children}</h1>
            ),
            h2: ({ children }) => (
              <h2 className="font-editorial text-lg font-bold text-slate-900 mt-5 mb-2">{children}</h2>
            ),
            h3: ({ children }) => (
              <h3 className="text-[15px] font-semibold text-slate-900 mt-4 mb-2 tracking-tight">
                {children}
              </h3>
            ),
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
              <blockquote className="my-3 rounded-md border border-slate-200 bg-slate-50/90 px-3.5 py-2.5 text-slate-700 text-[14px]">
                {children}
              </blockquote>
            ),
            code: ({ className: codeClass, children, ...props }) => {
              const isBlock = Boolean(codeClass && codeClass.includes('language-'));
              if (isBlock) {
                return (
                  <code
                    className={`block overflow-x-auto rounded-md bg-slate-900 text-slate-100 p-3 text-xs font-mono my-2.5 ${codeClass ?? ''}`}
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
              <div className="my-3 overflow-x-auto rounded-md border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-left text-[13.5px]">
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
