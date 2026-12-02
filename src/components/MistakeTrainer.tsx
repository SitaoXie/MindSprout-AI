import React, { useMemo, useState } from 'react';
import { AlertTriangle, Bot, CheckCircle2, Flame, Play, Target } from 'lucide-react';
import type { AIConfig, AIGradeResult, Chapter, Exercise, LearningState } from '../types/learning';
import {
  analyzeMistakeWeaknesses,
  buildTargetedDrillQueue,
  MISTAKE_GRADUATION_STREAK,
} from '../utils/mistakes';
import { ExerciseCard } from './ExerciseCard';

interface MistakeTrainerProps {
  chapters: Chapter[];
  state: LearningState;
  aiConfig: AIConfig;
  onExerciseOutcome: (params: {
    exercise: Exercise;
    userAnswer: string;
    score: number;
    aiFeedback?: AIGradeResult;
  }) => void;
  onAskAI: (prompt: string, contextLabel: string) => void;
  onOpenAIConfig: () => void;
  onJumpToPractice: () => void;
}

export const MistakeTrainer: React.FC<MistakeTrainerProps> = ({
  chapters,
  state,
  aiConfig,
  onExerciseOutcome,
  onAskAI,
  onOpenAIConfig,
  onJumpToPractice,
}) => {
  const [filterChapterId, setFilterChapterId] = useState<string>('');
  const [filterTag, setFilterTag] = useState<string>('');
  const [statusView, setStatusView] = useState<'active' | 'mastered'>('active');
  const [drillActive, setDrillActive] = useState(false);
  const [drillIndex, setDrillIndex] = useState(0);

  const weaknesses = useMemo(() => analyzeMistakeWeaknesses(state.mistakes), [state.mistakes]);

  const activeQueue = useMemo(
    () => buildTargetedDrillQueue(chapters, state.mistakes, filterChapterId || undefined, filterTag || undefined),
    [chapters, state.mistakes, filterChapterId, filterTag],
  );

  const masteredList = useMemo(() => {
    const map = new Map<string, { exercise: Exercise; chapterCode: string }>();
    for (const ch of chapters) {
      for (const ex of ch.exercises) {
        map.set(ex.id, { exercise: ex, chapterCode: ch.code });
      }
    }
    return Object.values(state.mistakes)
      .filter((m) => m.status === 'mastered')
      .map((m) => {
        const found = map.get(m.exerciseId);
        return found ? { ...found, mistake: m } : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [chapters, state.mistakes]);

  const currentDrillItem = activeQueue[Math.min(drillIndex, Math.max(0, activeQueue.length - 1))];

  const handleDiagnosePatternWithAI = () => {
    const summary = activeQueue
      .slice(0, 6)
      .map(
        (item, idx) =>
          `${idx + 1}. [${item.chapterCode}] ${item.exercise.title}（错${item.mistake.wrongCount}次，标签：${item.mistake.tags.join('/')}，上次诊断：${item.mistake.aiDiagnosis ?? '客观题作答错误'}）`,
      )
      .join('\n');

    onAskAI(
      `以下是我在《信息科学经典理论》中尚未攻克的错题清单，请帮我按【共性认知盲区】→【闭卷考试急救清单】→【1道综合变式检验题】做针对性复盘：\n\n${summary}`,
      '错题本全局诊断',
    );
  };

  return (
    <div className="mx-auto max-w-[1160px] px-4 sm:px-6 py-6 space-y-6">
      {/* Header & Weakness Breakdown */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-rose-700">
              自动收录 · 错因追踪 · 连续答对 {MISTAKE_GRADUATION_STREAK} 次出狱
            </div>
            <h1 className="mt-1 font-editorial text-2xl font-bold text-slate-950">错题本与针对性特训</h1>
            <p className="mt-1 text-xs text-slate-600">
              所有答错的客观题以及 AI 批改低于 75 分的主观推导题都会自动汇集于此，按薄弱知识点发起高频定点爆破。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeQueue.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleDiagnosePatternWithAI}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Bot className="h-3.5 w-3.5 text-sky-700" />
                  AI 剖析共性错因
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrillIndex(0);
                    setDrillActive((v) => !v);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  {drillActive ? '退出特训视图' : `开启针对性特训 (${activeQueue.length}题)`}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Weakness Tag Bar */}
        {weaknesses.length > 0 && (
          <div className="mt-5 pt-4 border-t border-slate-100">
            <div className="text-xs font-semibold text-slate-700 mb-2 flex items-center gap-1.5">
              <Flame className="h-3.5 w-3.5 text-rose-600" />
              高频薄弱标签（点击按标签定点筛选）：
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setFilterTag('')}
                className={`rounded border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                  filterTag === ''
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                全部标签
              </button>
              {weaknesses.map((w) => (
                <button
                  key={w.tag}
                  type="button"
                  onClick={() => setFilterTag(filterTag === w.tag ? '' : w.tag)}
                  className={`rounded border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                    filterTag === w.tag
                      ? 'border-rose-600 bg-rose-50 text-rose-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-rose-300'
                  }`}
                >
                  {w.tag}
                  <span className="ml-1.5 font-mono text-[11px] text-rose-700 tabular-nums">
                    错{w.totalWrongCount}次
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Targeted Drill Mode */}
      {drillActive && currentDrillItem ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50/60 px-4 py-3 text-xs">
            <div className="flex items-center gap-2 font-semibold text-rose-950">
              <Target className="h-4 w-4 text-rose-700" />
              针对性特训模式 · 第 {Math.min(drillIndex + 1, activeQueue.length)} / {activeQueue.length} 题
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={drillIndex <= 0}
                onClick={() => setDrillIndex((i) => Math.max(0, i - 1))}
                className="rounded border border-rose-200 bg-white px-2.5 py-1 text-rose-900 disabled:opacity-40 cursor-pointer"
              >
                上一题
              </button>
              <button
                type="button"
                disabled={drillIndex >= activeQueue.length - 1}
                onClick={() => setDrillIndex((i) => Math.min(activeQueue.length - 1, i + 1))}
                className="rounded border border-rose-200 bg-white px-2.5 py-1 text-rose-900 disabled:opacity-40 cursor-pointer"
              >
                下一题
              </button>
            </div>
          </div>

          <ExerciseCard
            key={`drill-${currentDrillItem.exercise.id}-${currentDrillItem.mistake.lastPracticedAt}`}
            exercise={currentDrillItem.exercise}
            chapterCode={currentDrillItem.chapterCode}
            attempt={state.attempts[currentDrillItem.exercise.id]}
            mistake={currentDrillItem.mistake}
            aiConfig={aiConfig}
            onOutcome={onExerciseOutcome}
            onAskAI={onAskAI}
            onOpenAIConfig={onOpenAIConfig}
            drillMode={true}
          />
        </section>
      ) : (
        /* Filter Bar & Mistake List */
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStatusView('active')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  statusView === 'active'
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                待攻克错题 ({activeQueue.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusView('mastered')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  statusView === 'mastered'
                    ? 'bg-slate-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                已毕业错题 ({masteredList.length})
              </button>
            </div>

            <select
              aria-label="按章节筛选错题"
              value={filterChapterId}
              onChange={(e) => setFilterChapterId(e.target.value)}
              className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
            >
              <option value="">全部章节</option>
              {chapters.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.code} · {ch.title}
                </option>
              ))}
            </select>
          </div>

          {statusView === 'active' ? (
            activeQueue.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-white p-10 text-center space-y-3">
                <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto" />
                <h3 className="text-base font-semibold text-slate-900">当前没有未攻克的错题</h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  去「课程速通 → 闭卷易考刷题」挑战各单元的高频边界题吧！任何答错或 AI 批改未过线的题目都会自动沉淀到这里。
                </p>
                <button
                  type="button"
                  onClick={onJumpToPractice}
                  className="rounded-md bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer"
                >
                  去刷闭卷易考题
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {activeQueue.map((item) => (
                  <ExerciseCard
                    key={item.exercise.id}
                    exercise={item.exercise}
                    chapterCode={item.chapterCode}
                    attempt={state.attempts[item.exercise.id]}
                    mistake={item.mistake}
                    aiConfig={aiConfig}
                    onOutcome={onExerciseOutcome}
                    onAskAI={onAskAI}
                    onOpenAIConfig={onOpenAIConfig}
                  />
                ))}
              </div>
            )
          ) : masteredList.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              在针对性特训中连续答对 {MISTAKE_GRADUATION_STREAK} 次的错题会自动归档到「已毕业错题」。
            </div>
          ) : (
            <div className="space-y-3">
              {masteredList.map((item) => (
                <div
                  key={item.exercise.id}
                  className="rounded-lg border border-emerald-200 bg-white p-4 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-emerald-700">{item.chapterCode}</span>
                      <span className="font-semibold text-slate-900">{item.exercise.title}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      曾错 {item.mistake.wrongCount} 次 · 已连续攻克 {item.mistake.consecutiveCorrect} 次 · 标签：{item.mistake.tags.join(' / ')}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    已彻底掌握
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};
