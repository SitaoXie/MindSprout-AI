import React, { useEffect, useState } from 'react';
import { Check, Eye, EyeOff, RotateCcw } from 'lucide-react';
import type { FormulaMemoryCard } from '../types/learning';
import { MarkdownMath } from './MarkdownMath';

interface FormulaClozeDeckProps {
  unitId: string;
  cards: FormulaMemoryCard[];
}

export const FormulaClozeDeck: React.FC<FormulaClozeDeckProps> = ({ unitId, cards }) => {
  const [clozeActive, setClozeActive] = useState(true);
  const [revealedMap, setRevealedMap] = useState<Record<number, boolean>>({});
  const [masteredMap, setMasteredMap] = useState<Record<number, boolean>>({});

  useEffect(() => {
    setClozeActive(true);
    setRevealedMap({});
    setMasteredMap({});
  }, [unitId]);

  const masteredCount = Object.values(masteredMap).filter(Boolean).length;

  const toggleReveal = (idx: number) => {
    setRevealedMap((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const toggleMastered = (idx: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setMasteredMap((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  return (
    <section
      aria-label="闭卷公式默写自检"
      className="mt-6 rounded-lg border border-slate-200 bg-slate-50/60 p-4 sm:p-5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80">
        <div>
          <div className="flex items-center gap-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-800">
              闭卷核心公式默写自检（30 秒考前抽查）
            </h4>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
              已默出 {masteredCount}/{cards.length}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            看着名称与适用前提，在脑中默写右侧公式，再点击卡片翻开核对。
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              const nextCloze = !clozeActive;
              setClozeActive(nextCloze);
              setRevealedMap({});
            }}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            {clozeActive ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
            {clozeActive ? '显示全部公式' : '一键遮罩默写'}
          </button>
          {masteredCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setMasteredMap({});
                setRevealedMap({});
                setClozeActive(true);
              }}
              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 cursor-pointer"
              title="重置默写勾选"
            >
              <RotateCcw className="h-3 w-3" />
              重置
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {cards.map((card, idx) => {
          const isVisible = !clozeActive || Boolean(revealedMap[idx]);
          const isMastered = Boolean(masteredMap[idx]);

          return (
            <div
              key={idx}
              className={`rounded-md border p-3.5 transition-colors text-left ${
                isMastered
                  ? 'border-emerald-300 bg-emerald-50/40'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900">
                    <MarkdownMath content={card.name} inline className="text-slate-900" />
                  </div>
                  {card.condition && (
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      <MarkdownMath content={card.condition} inline className="text-slate-500" />
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={(e) => toggleMastered(idx, e)}
                  aria-label={`${isMastered ? '取消已背熟' : '标记默出'}：${card.name}`}
                  className={`shrink-0 inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                    isMastered
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  <Check className="h-3 w-3" />
                  {isMastered ? '已背熟' : '标记默出'}
                </button>
              </div>

              {clozeActive ? (
                <button
                  type="button"
                  aria-expanded={isVisible}
                  aria-label={`${isVisible ? '收起' : '翻开'}「${card.name}」闭卷公式`}
                  onClick={() => toggleReveal(idx)}
                  className={`w-full text-left rounded transition-colors cursor-pointer ${
                    isVisible
                      ? 'bg-slate-50/80 border border-slate-200 px-3 py-2 text-sm overflow-x-auto hover:border-sky-300'
                      : 'border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-center text-xs text-slate-500 hover:border-sky-300 hover:text-sky-700'
                  }`}
                >
                  {isVisible ? (
                    <MarkdownMath content={card.formula} compact />
                  ) : (
                    <span>点击翻开核对闭卷公式</span>
                  )}
                </button>
              ) : (
                <div className="rounded bg-slate-50/80 border border-slate-100 px-3 py-2 text-sm overflow-x-auto">
                  <MarkdownMath content={card.formula} compact />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
