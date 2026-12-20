import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calculator,
  ChevronDown,
  ChevronUp,
  Compass,
} from 'lucide-react';
import type { FormulaSheetChapterGroup } from '../types/exam';
import { QUICK_MATH_CONSTANTS } from '../utils/examEngine';
import { MarkdownMath } from './MarkdownMath';

interface FormulaSideSheetProps {
  groups: FormulaSheetChapterGroup[];
  activeChapterFilter: string;
  onSelectChapterFilter: (chapterId: string) => void;
  highlightedFormulaRef?: string | null;
}

export const FormulaSideSheet: React.FC<FormulaSideSheetProps> = ({
  groups,
  activeChapterFilter,
  onSelectChapterFilter,
  highlightedFormulaRef,
}) => {
  const [constantsExpanded, setConstantsExpanded] = useState(true);
  const [expandedSymbols, setExpandedSymbols] = useState<Record<string, boolean>>({});

  const isMultiChapter = groups.length > 1;
  const visibleGroups =
    activeChapterFilter === 'all'
      ? groups
      : groups.filter((g) => g.chapterId === activeChapterFilter);

  const toggleSymbols = (chapterId: string) => {
    setExpandedSymbols((prev) => ({
      ...prev,
      [chapterId]: !prev[chapterId],
    }));
  };

  return (
    <aside
      aria-label="半开卷公式对照栏"
      className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden"
    >
      {/* Header */}
      <div className="border-b border-slate-200 bg-slate-50/80 px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="h-4 w-4 text-sky-700 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900 truncate">
              半开卷公式对照栏
            </h2>
          </div>
          <span className="font-mono text-[11px] font-semibold text-slate-500 shrink-0">
            边算边查
          </span>
        </div>

        {/* Highlighted formula pointer when user clicked "定位对应公式" */}
        {highlightedFormulaRef && (
          <div className="mt-2.5 rounded-lg border border-sky-200 bg-sky-50/80 px-3 py-2 text-xs text-sky-950">
            <div className="flex items-center gap-1.5 font-semibold text-sky-800 mb-1">
              <Compass className="h-3.5 w-3.5 shrink-0" />
              <span>当前题锁定公式提示</span>
            </div>
            <MarkdownMath content={highlightedFormulaRef} inline className="text-slate-900" />
          </div>
        )}

        {/* Chapter quick-jump tabs for multi-chapter comprehensive paper */}
        {isMultiChapter && (
          <div
            role="tablist"
            aria-label="公式章节筛选"
            className="mt-2.5 flex flex-wrap gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeChapterFilter === 'all'}
              onClick={() => onSelectChapterFilter('all')}
              className={`rounded px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                activeChapterFilter === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              全部 {groups.length} 章
            </button>
            {groups.map((g) => {
              const active = activeChapterFilter === g.chapterId;
              return (
                <button
                  key={g.chapterId}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectChapterFilter(g.chapterId)}
                  className={`rounded px-2 py-1 font-mono text-[11px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-700 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {g.chapterCode}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Scrollable Body */}
      <div className="divide-y divide-slate-100 lg:max-h-[calc(100vh-190px)] lg:overflow-y-auto">
        {/* Compact Quick-Calc Constants */}
        <div className="px-4 py-3 bg-slate-50/40">
          <button
            type="button"
            aria-expanded={constantsExpanded}
            onClick={() => setConstantsExpanded((v) => !v)}
            className="flex w-full items-center justify-between text-left cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <Calculator className="h-3.5 w-3.5 text-sky-700 shrink-0" />
              <MarkdownMath content="手算常用常数表（$\log_2$ / $\ln$ / $h_b$）" inline />
            </span>
            {constantsExpanded ? (
              <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            )}
          </button>

          {constantsExpanded && (
            <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {QUICK_MATH_CONSTANTS.map((c) => (
                <div
                  key={c.label}
                  className="flex items-center justify-between gap-1 rounded border border-slate-200/80 bg-white px-2 py-1 text-[11px]"
                >
                  <MarkdownMath content={c.label} inline className="text-slate-600" />
                  <MarkdownMath
                    content={c.value}
                    inline
                    className="font-mono font-semibold text-slate-900"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Chapter Formula Groups */}
        {visibleGroups.map((group) => {
          const symbolsOpen = Boolean(expandedSymbols[group.chapterId]);
          return (
            <section key={group.chapterId} className="px-4 py-3.5 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-900 flex items-center gap-2">
                  <span className="font-mono text-sky-800">{group.chapterCode}</span>
                  <span className="truncate">{group.chapterTitle}</span>
                </h3>
                <span className="text-[11px] font-mono text-slate-400 shrink-0">
                  {group.formulas.length} 条公式
                </span>
              </div>

              {/* Core Formula Cards */}
              <div className="space-y-2">
                {group.formulas.map((f) => (
                  <div
                    key={f.id}
                    className="rounded-lg border border-slate-200/90 bg-slate-50/50 px-3 py-2.5"
                  >
                    <div className="text-[12px] font-semibold text-slate-800">
                      <MarkdownMath content={f.title} inline />
                    </div>
                    <div className="mt-1.5 overflow-x-auto text-slate-950">
                      <MarkdownMath content={f.formula} compact />
                    </div>
                    {f.note && (
                      <div className="mt-1 text-[11.5px] leading-snug text-slate-600">
                        <MarkdownMath content={f.note} inline />
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Collapsible Symbol Glossary */}
              {group.symbols.length > 0 && (
                <div className="rounded-lg border border-slate-200/80 bg-white">
                  <button
                    type="button"
                    aria-expanded={symbolsOpen}
                    onClick={() => toggleSymbols(group.chapterId)}
                    className="flex w-full items-center justify-between px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <span>符号白话速查（{group.symbols.length} 个）</span>
                    {symbolsOpen ? (
                      <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                    )}
                  </button>
                  {symbolsOpen && (
                    <div className="border-t border-slate-100 divide-y divide-slate-100 px-3 py-1">
                      {group.symbols.map((sym) => (
                        <div
                          key={sym.symbol}
                          className="py-1.5 text-[11.5px] flex items-start gap-2"
                        >
                          <span className="shrink-0 font-semibold text-sky-900 min-w-[3.5rem]">
                            <MarkdownMath content={sym.symbol} inline />
                          </span>
                          <span className="text-slate-600 leading-snug">
                            <strong className="text-slate-800 font-semibold">
                              {sym.plainName}：
                            </strong>
                            <MarkdownMath content={sym.meaning} inline />
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* High-Signal Boundary Traps */}
              {group.traps.length > 0 && (
                <div className="rounded-lg border-l-2 border-amber-500 bg-amber-50/50 px-3 py-2 space-y-1">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-900">
                    <AlertTriangle className="h-3 w-3 text-amber-700 shrink-0" />
                    <span>本章常见易错陷阱</span>
                  </div>
                  <ul className="space-y-1 text-[11.5px] leading-snug text-amber-950/90">
                    {group.traps.map((trap, idx) => (
                      <li key={idx} className="flex gap-1.5">
                        <span className="text-amber-700 shrink-0">•</span>
                        <MarkdownMath content={trap} inline />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </aside>
  );
};
