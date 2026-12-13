import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, ListOrdered, Sparkles } from 'lucide-react';
import type { WorkedExample } from '../types/learning';
import { MarkdownMath } from './MarkdownMath';

interface WorkedExampleBoxProps {
  unitId: string;
  example: WorkedExample;
  onAskAI?: (prompt: string) => void;
  leadMode?: boolean;
  standalone?: boolean;
}

export const WorkedExampleBox: React.FC<WorkedExampleBoxProps> = ({
  unitId,
  example,
  onAskAI,
  leadMode = false,
  standalone = false,
}) => {
  const initialRevealed = leadMode ? Math.min(1, example.steps.length) : 0;
  const [revealedCount, setRevealedCount] = useState(initialRevealed);

  useEffect(() => {
    setRevealedCount(leadMode ? Math.min(1, example.steps.length) : 0);
  }, [unitId, leadMode, example.steps.length]);

  const totalSteps = example.steps.length;
  const allRevealed = revealedCount >= totalSteps;

  return (
    <section
      aria-label="闭卷示范例题"
      className={
        standalone
          ? 'rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-3.5'
          : 'mt-6 rounded-lg border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-3.5'
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b border-slate-200/80">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-800">
            <ListOrdered className="h-3.5 w-3.5" />
            {leadMode
              ? 'STEP 1 · 先用一道母题直接看懂公式怎么用'
              : '闭卷示范例题（Worked Example · 先默想一步再揭晓）'}
          </div>
          <h4 className="mt-1 text-sm sm:text-base font-semibold text-slate-950">
            <MarkdownMath content={example.title} inline className="text-slate-950" />
          </h4>
        </div>

        <div className="flex items-center gap-1.5">
          {onAskAI && (
            <button
              type="button"
              onClick={() =>
                onAskAI(
                  `请帮我拆解本节示范例题「${example.title}」的解题突破口和最容易算错的地方：\n${example.question}`
                )
              }
              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-sky-300 hover:text-sky-800 transition-colors cursor-pointer"
            >
              <Sparkles className="h-3 w-3 text-sky-700" />
              问 AI 思路
            </button>
          )}
          <button
            type="button"
            onClick={() => setRevealedCount(allRevealed ? 0 : totalSteps)}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            {allRevealed ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
            {allRevealed ? '重新遮盖自测' : '展开全部步骤'}
          </button>
        </div>
      </div>

      {/* Problem statement */}
      <div className="rounded-md border border-slate-200 bg-slate-50/50 p-3.5 text-sm">
        <div className="text-[11px] font-semibold text-slate-500 mb-1">例题题干</div>
        <MarkdownMath content={example.question} compact />
      </div>

      {/* Step-by-step scaffolding */}
      <div className="space-y-2.5">
        {example.steps.slice(0, revealedCount).map((step, idx) => (
          <div
            key={idx}
            className="rounded-md border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
          >
            <div className="text-[11px] font-semibold font-mono text-sky-700 mb-1">
              STEP {idx + 1} / {totalSteps}
            </div>
            <MarkdownMath content={step} compact />
          </div>
        ))}

        {!allRevealed && (
          <button
            type="button"
            onClick={() => setRevealedCount((c) => Math.min(totalSteps, c + 1))}
            className="w-full rounded-md border border-dashed border-sky-300 bg-sky-50/50 px-3.5 py-2.5 text-xs font-semibold text-sky-800 hover:bg-sky-50 transition-colors cursor-pointer"
          >
            {revealedCount === 0
              ? `先在草稿纸上列出第 1 步，再点击揭晓（共 ${totalSteps} 步）`
              : `继续揭晓第 ${revealedCount + 1} / ${totalSteps} 步 →`}
          </button>
        )}

        {allRevealed && (
          <div className="rounded-md border border-emerald-200 bg-emerald-50/50 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-950">
            <span className="font-semibold text-emerald-800">闭卷母题套路总结：</span>
            <MarkdownMath content={example.takeaway} compact />
          </div>
        )}
      </div>
    </section>
  );
};
