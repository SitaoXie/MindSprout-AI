import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bot,
  Calculator,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Compass,
  GraduationCap,
  Lightbulb,
  XCircle,
} from 'lucide-react';
import type {
  AIConfig,
  AIGradeResult,
  Chapter,
  Exercise,
  KnowledgeUnit,
  LearningState,
  UnitPedagogicalGuide,
} from '../types/learning';
import {
  cleanAcademicJargon,
  extractFormalSectionTitles,
  getExerciseTypeShortLabel,
  GUIDED_STEPS,
  loadGuidedMaxStepMap,
  saveGuidedMaxStep,
  type GuidedStep,
} from '../utils/studyFlow';
import { MarkdownMath } from './MarkdownMath';
import { InteractiveWidgetHost } from './InteractiveWidgets';
import { WorkedExampleBox } from './WorkedExampleBox';
import { ExerciseCard } from './ExerciseCard';
import { FormulaClozeDeck } from './FormulaClozeDeck';

interface GuidedLessonFlowProps {
  chapter: Chapter;
  unit: KnowledgeUnit;
  guide?: UnitPedagogicalGuide;
  unitInlineExercises: Exercise[];
  state: LearningState;
  aiConfig: AIConfig;
  isUnitCompleted: boolean;
  nextUnitTarget: { chapterId: string; chapterCode: string; unitId: string; unitTitle: string } | null;
  onSelectUnit: (chapterId: string, unitId: string) => void;
  onToggleUnitComplete: (chapter: Chapter, unit: KnowledgeUnit) => void;
  onExerciseOutcome: (params: {
    exercise: Exercise;
    userAnswer: string;
    score: number;
    aiFeedback?: AIGradeResult;
  }) => void;
  onAskAI: (prompt: string, contextLabel: string) => void;
  onOpenAIConfig: () => void;
  onGoFeynman: () => void;
  onGoAllPractice: () => void;
}

export const GuidedLessonFlow: React.FC<GuidedLessonFlowProps> = ({
  chapter,
  unit,
  guide,
  unitInlineExercises,
  state,
  aiConfig,
  isUnitCompleted,
  nextUnitTarget,
  onSelectUnit,
  onToggleUnitComplete,
  onExerciseOutcome,
  onAskAI,
  onOpenAIConfig,
  onGoFeynman,
  onGoAllPractice,
}) => {
  const [step, setStep] = useState<GuidedStep>(1);
  const [maxStepMap, setMaxStepMap] = useState<Record<string, GuidedStep>>(() => loadGuidedMaxStepMap());
  const [quickChoice, setQuickChoice] = useState<string | null>(null);
  const [inlineExerciseIdx, setInlineExerciseIdx] = useState(0);
  const [formalExpanded, setFormalExpanded] = useState(false);

  // Reset per-unit interactive step state when switching micro-units
  useEffect(() => {
    setStep(1);
    setQuickChoice(null);
    setInlineExerciseIdx(0);
    setFormalExpanded(false);
  }, [unit.id]);

  const goToStep = (next: GuidedStep) => {
    setStep(next);
    setMaxStepMap(saveGuidedMaxStep(unit.id, next));
  };

  const maxReached = maxStepMap[unit.id] ?? 1;
  const formalSectionTitles = extractFormalSectionTitles(unit.formalContent);
  const cleanedFormalContent = cleanAcademicJargon(unit.formalContent);
  const safeInlineIdx = Math.min(inlineExerciseIdx, Math.max(0, unitInlineExercises.length - 1));
  const activeInlineExercise = unitInlineExercises[safeInlineIdx];

  const isQuickCorrect = guide && quickChoice === guide.quickCheck.correctOptionId;

  return (
    <div className="space-y-4">
      {/* 4-Step Horizontal Progress Stepper */}
      <nav
        aria-label="微单元四步闯关进度"
        className="rounded-xl border border-slate-200 bg-white p-2.5 sm:p-3"
      >
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {GUIDED_STEPS.map((item) => {
            const active = step === item.step;
            const visited = item.step < step || maxReached > item.step || (item.step === 4 && isUnitCompleted);
            return (
              <button
                key={item.step}
                type="button"
                aria-current={active ? 'step' : undefined}
                onClick={() => goToStep(item.step)}
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-sky-600 bg-sky-50/80 text-sky-950'
                    : visited
                      ? 'border-emerald-200 bg-emerald-50/40 text-slate-800 hover:bg-emerald-50'
                      : 'border-slate-200 bg-slate-50/60 text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold ${
                    active
                      ? 'bg-sky-700 text-white'
                      : visited
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {visited && !active ? '✓' : item.step}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{item.shortTitle}</div>
                  <div className="text-[10px] text-slate-500 hidden md:block truncate">
                    第 {item.step} 步
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </nav>

      {/* STEP 1: Zero-Formula Intuition + Visual Diagram */}
      {step === 1 && (
        <section
          aria-label="第 1 步 零公式看懂场景与图解"
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-200/80">
            <div>
              <div className="text-xs font-semibold text-sky-800">
                第 1 步 / 共 4 步 · 先看懂场景（暂时不背任何公式）
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                只要先搞清楚“这东西在现实里干嘛用的”，下一步看公式就不会发懵。
              </p>
            </div>
            {guide && (
              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 max-w-md">
                <span className="font-semibold text-slate-900">学前只需懂：</span>
                <MarkdownMath content={guide.prerequisiteTip} inline className="text-slate-700" />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-lg border border-sky-200 bg-sky-50/40 p-4 space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-900">
                <Compass className="h-3.5 w-3.5 text-sky-700" />
                一句话抓核心
              </div>
              <MarkdownMath content={cleanAcademicJargon(unit.oneLiner)} compact />
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                <Lightbulb className="h-3.5 w-3.5 text-amber-600" />
                生活类比与画面感
              </div>
              <MarkdownMath content={cleanAcademicJargon(unit.intuition)} compact />
            </div>
          </div>

          {unit.widgetId && <InteractiveWidgetHost widgetId={unit.widgetId} />}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() =>
                onAskAI(
                  `我是零基础第一次学【${unit.title}】，先别列一堆公式，请用一个最通俗的生活例子给我讲清楚为什么要引入这个概念。`,
                  `${chapter.code} · 零基础直觉`,
                )
              }
              className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 hover:text-sky-900 cursor-pointer"
            >
              <Bot className="h-3.5 w-3.5" />
              还是有点抽象？让 AI 换个生活例子讲
            </button>

            <button
              type="button"
              onClick={() => goToStep(2)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              看懂直觉了，去认本节核心公式
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 2: Minimal Core Formulas + Plain-Chinese Symbol Decoder (NEVER COLLAPSED) */}
      {step === 2 && (
        <section
          aria-label="第 2 步 必认公式与符号白话翻译"
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
        >
          <div className="pb-3 border-b border-slate-200/80">
            <div className="text-xs font-semibold text-sky-800">
              第 2 步 / 共 4 步 · 本节必认公式与符号白话翻译
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              不用背整本教材！先把下面 {guide?.coreFormulas.length ?? 1} 个最核心公式里的每个字母认清楚。
            </p>
          </div>

          {guide ? (
            <>
              <div className="space-y-3">
                {guide.coreFormulas.map((cf, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-sky-200/90 bg-sky-50/30 p-4 space-y-2"
                  >
                    <div className="text-xs font-semibold text-slate-900">
                      <MarkdownMath content={cf.title} inline className="text-slate-900" />
                    </div>
                    <div className="rounded-md border border-slate-200/80 bg-white px-3.5 py-2.5 overflow-x-auto">
                      <MarkdownMath content={cf.formula} compact />
                    </div>
                    <div className="text-xs text-slate-700 leading-relaxed">
                      <span className="font-semibold text-sky-900">人话翻译：</span>
                      <MarkdownMath content={cf.oneLineRead} inline className="text-slate-700" />
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-slate-900">
                  逐符号白话对照表（看到字母不再懵）
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {guide.symbolGlossary.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-slate-200 bg-slate-50/50 p-3 flex items-start gap-3"
                    >
                      <div className="shrink-0 rounded border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-sky-900">
                        <MarkdownMath content={item.symbol} inline />
                      </div>
                      <div className="min-w-0 text-xs">
                        <div className="font-semibold text-slate-900">
                          <MarkdownMath content={item.plainName} inline className="text-slate-900" />
                        </div>
                        <div className="mt-0.5 text-slate-600 leading-relaxed">
                          <MarkdownMath content={item.meaning} inline className="text-slate-600" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-lg border border-slate-200 bg-slate-50/40 p-4">
              <MarkdownMath content={cleanedFormalContent} />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => goToStep(1)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              上一步：回看直觉
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  onAskAI(
                    `请帮我把【${unit.title}】里最核心的公式拆成“每一项为什么要这样写”，用大白话逐符号讲一遍。`,
                    `${chapter.code} · 符号拆解`,
                  )
                }
                className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-700 hover:text-sky-900 cursor-pointer"
              >
                <Bot className="h-3.5 w-3.5" />
                有符号没看懂？问 AI
              </button>
              <button
                type="button"
                onClick={() => goToStep(3)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                认清符号了，动手算个 30 秒热身
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* STEP 3: 30-Second Concrete Warm-Up Calculation + 1-Click Quick Comprehension Check */}
      {step === 3 && (
        <section
          aria-label="第 3 步 30 秒数字热身与秒懂小测"
          className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
        >
          <div className="pb-3 border-b border-slate-200/80">
            <div className="text-xs font-semibold text-emerald-800">
              第 3 步 / 共 4 步 · 30 秒数字热身 &amp; 1 道秒懂小测
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              先用最简单的具体数字亲手算通，再点选下面 1 道确认题——过关就能稳稳接住考试题！
            </p>
          </div>

          {guide && (
            <>
              {/* Toy Numerical Warmup */}
              <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 sm:p-5 space-y-3">
                <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-950">
                  <Calculator className="h-4 w-4 text-sky-700 shrink-0" />
                  <MarkdownMath content={guide.warmupExample.title} inline className="text-slate-950" />
                </div>
                <div className="rounded-md border border-slate-200 bg-white p-3 text-sm text-slate-800">
                  <MarkdownMath content={guide.warmupExample.setup} compact />
                </div>
                <ol className="space-y-2">
                  {guide.warmupExample.steps.map((st, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 rounded-md border border-slate-200/80 bg-white px-3.5 py-2.5 text-sm"
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-100 font-mono text-[11px] font-bold text-sky-800">
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <MarkdownMath content={st} compact />
                      </div>
                    </li>
                  ))}
                </ol>
                <div className="rounded-md border border-emerald-200 bg-emerald-50/60 px-3.5 py-2.5 text-xs text-emerald-950">
                  <span className="font-semibold">热身收获：</span>
                  <MarkdownMath content={guide.warmupExample.result} inline className="text-emerald-950" />
                </div>
              </div>

              {/* 1-Click Quick Comprehension Check */}
              <div
                aria-label="秒懂确认小测"
                className="rounded-lg border border-sky-200 bg-sky-50/30 p-4 sm:p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-sky-900">
                    秒懂确认小测（点一下验证刚才真的懂了）
                  </span>
                  {quickChoice && (
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${
                        isQuickCorrect ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {isQuickCorrect ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          答对了，思路很稳
                        </>
                      ) : (
                        <>
                          <XCircle className="h-3.5 w-3.5" />
                          差一点，看下面解析
                        </>
                      )}
                    </span>
                  )}
                </div>

                <div className="text-sm font-medium text-slate-900">
                  <MarkdownMath content={guide.quickCheck.question} compact />
                </div>

                <div className="space-y-2">
                  {guide.quickCheck.options.map((opt) => {
                    const isPicked = quickChoice === opt.id;
                    const isRightOpt = opt.id === guide.quickCheck.correctOptionId;
                    let cls =
                      'border-slate-200 bg-white text-slate-800 hover:border-sky-400 hover:bg-sky-50/40';
                    if (quickChoice) {
                      if (isRightOpt) {
                        cls = 'border-emerald-500 bg-emerald-50 text-emerald-950';
                      } else if (isPicked) {
                        cls = 'border-rose-400 bg-rose-50 text-rose-950';
                      } else {
                        cls = 'border-slate-200 bg-white/70 text-slate-500';
                      }
                    }

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setQuickChoice(opt.id)}
                        className={`w-full flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer ${cls}`}
                      >
                        <span className="font-mono font-bold shrink-0 mt-0.5">{opt.id}.</span>
                        <span className="flex-1 leading-relaxed">
                          <MarkdownMath content={opt.text} inline />
                        </span>
                      </button>
                    );
                  })}
                </div>

                {quickChoice && (
                  <div className="rounded-md border border-slate-200 bg-white p-3 text-xs text-slate-700 leading-relaxed">
                    <span className="font-semibold text-slate-900">解析：</span>
                    <MarkdownMath content={guide.quickCheck.explanation} inline className="text-slate-700" />
                  </div>
                )}
              </div>
            </>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => goToStep(2)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              上一步：回看公式与符号
            </button>

            <button
              type="button"
              onClick={() => goToStep(4)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer"
            >
              热身懂了，挑战考试母题与随堂刷题
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </section>
      )}

      {/* STEP 4: Exam Worked Example + Inline Unit Drills + Traps + On-Demand Formal Derivation */}
      {step === 4 && (
        <div className="space-y-5">
          {/* Exam-Level Worked Example */}
          {unit.workedExample && (
            <WorkedExampleBox
              unitId={unit.id}
              example={unit.workedExample}
              onAskAI={(prompt) => onAskAI(prompt, `${chapter.code} 考试母题`)}
              leadMode
              standalone
            />
          )}

          {/* Inline Unit Exercises */}
          {activeInlineExercise && (
            <section
              aria-label="本节随堂即练"
              className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-200/80">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                    <GraduationCap className="h-4 w-4" />
                    随堂刷题巩固（答错自动进错题本，练完真正拿下这节）
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    先从简单客观题练手，再做计算与推导题。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onGoAllPractice}
                  className="text-xs font-medium text-sky-700 hover:text-sky-900 cursor-pointer shrink-0"
                >
                  查看本章全部 {chapter.exercises.length} 题 →
                </button>
              </div>

              {unitInlineExercises.length > 1 && (
                <div
                  role="tablist"
                  aria-label="本节随堂题目切换"
                  className="flex flex-wrap items-center gap-1.5"
                >
                  {unitInlineExercises.map((ex, idx) => {
                    const isSelected = idx === safeInlineIdx;
                    const passed = state.attempts[ex.id]?.passed;
                    const hasActiveMistake = state.mistakes[ex.id]?.status === 'active';
                    return (
                      <button
                        key={ex.id}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        onClick={() => setInlineExerciseIdx(idx)}
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        <span>
                          第 {idx + 1} 题 · {getExerciseTypeShortLabel(ex.type)}
                        </span>
                        {passed && (
                          <CheckCircle2
                            className={`h-3.5 w-3.5 ${isSelected ? 'text-emerald-300' : 'text-emerald-600'}`}
                          />
                        )}
                        {!passed && hasActiveMistake && (
                          <span className="text-[10px] font-semibold text-rose-500">错题</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              <ExerciseCard
                key={activeInlineExercise.id}
                exercise={activeInlineExercise}
                chapterCode={chapter.code}
                attempt={state.attempts[activeInlineExercise.id]}
                mistake={state.mistakes[activeInlineExercise.id]}
                aiConfig={aiConfig}
                onOutcome={onExerciseOutcome}
                onAskAI={onAskAI}
                onOpenAIConfig={onOpenAIConfig}
              />

              {unitInlineExercises.length > 1 && safeInlineIdx < unitInlineExercises.length - 1 && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setInlineExerciseIdx(safeInlineIdx + 1)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    下一道随堂题（第 {safeInlineIdx + 2} / {unitInlineExercises.length} 题 ·{' '}
                    {getExerciseTypeShortLabel(unitInlineExercises[safeInlineIdx + 1].type)}）→
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Exam Traps (Cleaned of intimidating proposition codes) */}
          {unit.boundaryTraps.length > 0 && (
            <section
              aria-label="闭卷高频避坑"
              className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 sm:p-5 space-y-2.5"
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                <AlertCircle className="h-4 w-4 text-amber-700" />
                考场只记这 {unit.boundaryTraps.length} 条关键避坑
              </div>
              <ul className="space-y-2 text-sm text-amber-950/90 list-disc pl-5">
                {unit.boundaryTraps.map((trap, idx) => (
                  <li key={idx}>
                    <MarkdownMath content={cleanAcademicJargon(trap)} compact />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Collapsible Full Rigorous Derivation (Only long proofs are collapsed!) */}
          <section
            aria-label="完整严谨推导"
            className="rounded-xl border border-slate-200 bg-white overflow-hidden"
          >
            <button
              type="button"
              aria-expanded={formalExpanded}
              onClick={() => setFormalExpanded((v) => !v)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3.5 sm:px-5 text-left hover:bg-slate-50/80 transition-colors cursor-pointer"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-900">
                    完整严谨推导与进阶细节（按需展开查证，核心公式已在第 2 步学过）
                  </span>
                  {formalSectionTitles.length > 0 && (
                    <span className="font-mono text-[11px] text-slate-500">
                      共 {formalSectionTitles.length} 节
                    </span>
                  )}
                </div>
                {formalSectionTitles.length > 0 && (
                  <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                    包含：{formalSectionTitles.join(' · ')}
                  </p>
                )}
              </div>
              <span className="shrink-0 inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700">
                {formalExpanded ? '收起推导' : '展开推导'}
                {formalExpanded ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
              </span>
            </button>

            {formalExpanded && (
              <div className="border-t border-slate-200 p-5 sm:p-6">
                <MarkdownMath content={cleanedFormalContent} />
              </div>
            )}
          </section>

          {/* Optional Formula Active Recall Cloze Deck */}
          {unit.memoryCards && unit.memoryCards.length > 0 && (
            <FormulaClozeDeck
              unitId={unit.id}
              cards={unit.memoryCards}
              defaultCollapsed
              standalone
            />
          )}

          {/* Bottom Completion & Next Micro-Unit Action Bar */}
          <section className="rounded-xl border border-slate-200 bg-white px-5 py-4 sm:px-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => goToStep(3)}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                回看热身
              </button>
              <button
                type="button"
                onClick={() => onToggleUnitComplete(chapter, unit)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  isUnitCompleted
                    ? 'border border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                    : 'bg-sky-700 text-white hover:bg-sky-800'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                {isUnitCompleted ? '已加入复习队列（点击取消）' : '标记已学懂 · 加入遗忘曲线'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onGoFeynman}
                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                费曼检验
              </button>
              {nextUnitTarget ? (
                <button
                  type="button"
                  onClick={() => {
                    if (!isUnitCompleted) {
                      onToggleUnitComplete(chapter, unit);
                    }
                    onSelectUnit(nextUnitTarget.chapterId, nextUnitTarget.unitId);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  下一节：{nextUnitTarget.chapterCode} {nextUnitTarget.unitTitle.slice(0, 12)}
                  {nextUnitTarget.unitTitle.length > 12 ? '…' : ''}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onGoAllPractice}
                  className="rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                >
                  刷本章全部 {chapter.exercises.length} 题 →
                </button>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
