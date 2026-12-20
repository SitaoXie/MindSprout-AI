import React, { useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  HelpCircle,
  Loader2,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type {
  AIConfig,
  AIGradeResult,
  Exercise,
  ExerciseAttempt,
  ImageAttachment,
  MistakeRecord,
} from '../types/learning';
import { gradeObjectiveExercise, MISTAKE_GRADUATION_STREAK } from '../utils/mistakes';
import { gradeAnswerWithAI, isAIConfigReady } from '../utils/aiClient';
import { buildExerciseAskAIPrompt } from '../utils/aiPrompts';
import { MarkdownMath } from './MarkdownMath';
import { MathInputEditor } from './MathInputEditor';

interface ExerciseCardProps {
  exercise: Exercise;
  chapterCode?: string;
  attempt?: ExerciseAttempt;
  mistake?: MistakeRecord;
  aiConfig: AIConfig;
  onOutcome: (params: {
    exercise: Exercise;
    userAnswer: string;
    score: number;
    aiFeedback?: AIGradeResult;
  }) => void;
  onAskAI: (prompt: string, contextLabel: string) => void;
  onOpenAIConfig: () => void;
  drillMode?: boolean;
}

const TYPE_LABEL: Record<Exercise['type'], string> = {
  choice: '单选题',
  multi: '多选题',
  calculation: '计算/推导题',
  proof: '证明/辨析题',
};

const DIFF_LABEL: Record<1 | 2 | 3, string> = {
  1: '基础直觉 L1',
  2: '核心边界 L2',
  3: '硬核证明 L3',
};

/**
 * High-cohesion reusable Exercise solver card.
 * Shared across Chapter Practice and Targeted Mistake Training views.
 */
export const ExerciseCard: React.FC<ExerciseCardProps> = ({
  exercise,
  chapterCode,
  attempt,
  mistake,
  aiConfig,
  onOutcome,
  onAskAI,
  onOpenAIConfig,
  drillMode = false,
}) => {
  const isObjective = exercise.type === 'choice' || exercise.type === 'multi';
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [textAnswer, setTextAnswer] = useState<string>(attempt?.userAnswer ?? '');
  const [answerImages, setAnswerImages] = useState<ImageAttachment[]>([]);
  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(Boolean(attempt && !drillMode));
  const [localFeedback, setLocalFeedback] = useState<string | null>(null);
  const [aiGrading, setAiGrading] = useState(false);
  const [liveThinking, setLiveThinking] = useState('');
  const [thinkingExpanded, setThinkingExpanded] = useState(aiConfig.showThinkingByDefault);
  const [aiError, setAiError] = useState<string | null>(null);
  const [latestGrade, setLatestGrade] = useState<AIGradeResult | undefined>(
    drillMode ? undefined : attempt?.aiFeedback,
  );

  const toggleOption = (id: string) => {
    if (exercise.type === 'choice') {
      setSelectedIds([id]);
    } else {
      setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    }
  };

  const handleObjectiveSubmit = () => {
    if (selectedIds.length === 0) return;
    const res = gradeObjectiveExercise(exercise, selectedIds);
    setLocalFeedback(res.feedback);
    setShowSolution(true);
    onOutcome({
      exercise,
      userAnswer: selectedIds.join(', '),
      score: res.score,
    });
  };

  const handleAIGrade = async () => {
    if (!textAnswer.trim() && answerImages.length === 0) return;
    if (!isAIConfigReady(aiConfig)) {
      onOpenAIConfig();
      return;
    }
    setAiGrading(true);
    setAiError(null);
    setLiveThinking('');
    try {
      const result = await gradeAnswerWithAI(
        aiConfig,
        {
          mode: 'exercise',
          title: exercise.title,
          prompt: exercise.prompt,
          referenceAnswer: exercise.referenceAnswer,
          rubricPoints: exercise.rubricPoints,
          userAnswer: textAnswer,
          userImages: answerImages.length > 0 ? answerImages : undefined,
        },
        (think) => setLiveThinking(think),
      );
      setLatestGrade(result);
      setShowSolution(true);
      onOutcome({
        exercise,
        userAnswer: textAnswer.trim() || `[附带 ${answerImages.length} 张手写图作答]`,
        score: result.score,
        aiFeedback: result,
      });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI 批改失败，请检查接口配置（附带图片需使用支持视觉的模型）。');
    } finally {
      setAiGrading(false);
    }
  };

  const handleSelfGrade = (score: number, label: string) => {
    const manualResult: AIGradeResult = {
      score,
      passed: score >= 75,
      masteryGap: score >= 75 ? `已完成对照自检（${label}）。` : `自检标记存在薄弱点（${label}），已自动收入错题本。`,
      strengths: score >= 75 ? ['核心思路与参考要点一致'] : [],
      weaknesses: score < 75 ? ['仍有推导或边界条件未完全写清，建议针对性重练'] : [],
      idealAnswerSummary: '',
      suggestedNextStep: score >= 75 ? '进入下一题或尝试用费曼语言复述。' : '查看下方参考解析后关闭解析重做一遍。',
      isLocalHeuristic: true,
    };
    setLatestGrade(manualResult);
    setShowSolution(true);
    onOutcome({
      exercise,
      userAnswer: textAnswer || '（自评记录）',
      score,
      aiFeedback: manualResult,
    });
  };

  const thinkingText = liveThinking || latestGrade?.thinking || '';

  return (
    <article
      className="rounded-lg border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
      data-exercise-id={exercise.id}
    >
      {/* Header metadata — zero pill badges, clean inline typography */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
          {chapterCode && <span className="font-mono font-semibold text-sky-700">{chapterCode}</span>}
          <span className="font-medium text-slate-700">{TYPE_LABEL[exercise.type]}</span>
          <span className="text-slate-300">·</span>
          <span>{DIFF_LABEL[exercise.difficulty]}</span>
          {exercise.tags.slice(0, 3).map((tag) => (
            <React.Fragment key={tag}>
              <span className="text-slate-300">/</span>
              <span className="text-slate-500">{tag}</span>
            </React.Fragment>
          ))}
        </div>

        <div className="flex items-center gap-3 text-xs">
          {mistake && mistake.status === 'active' && (
            <span className="inline-flex items-center gap-1 font-medium text-rose-700">
              <AlertTriangle className="h-3.5 w-3.5" />
              错题追踪中（错 {mistake.wrongCount} 次 · 连对 {mistake.consecutiveCorrect}/{MISTAKE_GRADUATION_STREAK}）
            </span>
          )}
          {attempt?.passed && (!mistake || mistake.status === 'mastered') && (
            <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              已过关 ({attempt.score}分)
            </span>
          )}
          <button
            type="button"
            onClick={() =>
              onAskAI(
                buildExerciseAskAIPrompt(exercise, selectedIds, Boolean(localFeedback)),
                `题目 · ${exercise.title}`,
              )
            }
            className="inline-flex items-center gap-1 font-medium text-sky-700 hover:text-sky-900 cursor-pointer"
          >
            <Bot className="h-3.5 w-3.5" />
            问 AI
          </button>
        </div>
      </div>

      {/* Title & Prompt */}
      <h4 className="mt-3.5 text-base font-semibold text-slate-900">
        <MarkdownMath content={exercise.title} inline className="text-slate-900" />
      </h4>
      <div className="mt-2">
        <MarkdownMath content={exercise.prompt} />
      </div>

      {/* Answer Interaction Area */}
      {isObjective && exercise.options ? (
        <div className="mt-4 space-y-2">
          {exercise.options.map((opt) => {
            const isSelected = selectedIds.includes(opt.id);
            const isCorrectOpt = exercise.correctOptionIds?.includes(opt.id);
            let rowStyle = 'border-slate-200 bg-white hover:border-slate-300';
            if (showSolution && isCorrectOpt) {
              rowStyle = 'border-emerald-400 bg-emerald-50/50';
            } else if (showSolution && isSelected && !isCorrectOpt) {
              rowStyle = 'border-rose-400 bg-rose-50/50';
            } else if (isSelected) {
              rowStyle = 'border-sky-600 bg-sky-50/50';
            }

            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => toggleOption(opt.id)}
                className={`w-full text-left rounded-md border px-3.5 py-2.5 flex items-start gap-3 transition-colors cursor-pointer ${rowStyle}`}
              >
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded text-xs font-mono font-semibold border ${
                    isSelected
                      ? 'border-sky-700 bg-sky-700 text-white'
                      : 'border-slate-300 bg-slate-50 text-slate-700'
                  }`}
                >
                  {opt.id}
                </span>
                <div className="flex-1 min-w-0">
                  <MarkdownMath content={opt.text} compact />
                </div>
              </button>
            );
          })}

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={handleObjectiveSubmit}
              className="rounded-md bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              提交判题
            </button>
            <button
              type="button"
              onClick={() => setShowHint((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              {showHint ? '收起提示' : '查看提示'}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <MathInputEditor
            id={`ans-${exercise.id}`}
            label="你的解答（Markdown + LaTeX / 手写图）"
            value={textAnswer}
            onChange={setTextAnswer}
            images={answerImages}
            onImagesChange={setAnswerImages}
            rows={4}
            defaultPreview={true}
            placeholder="写出核心推导步骤与最终公式，如 $$I(X;Y) = H(Y) - H(Y|X)$$，或直接 Ctrl+V 粘贴手写解答照片..."
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={aiGrading || (!textAnswer.trim() && answerImages.length === 0)}
                onClick={handleAIGrade}
                className="inline-flex items-center gap-1.5 rounded-md bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {aiGrading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                {aiGrading ? 'AI 批改中...' : 'AI 智能批改与漏洞诊断'}
              </button>

              <button
                type="button"
                onClick={() => setShowSolution((v) => !v)}
                className="rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                {showSolution ? '收起参考解析' : '查看参考解析并自评'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowHint((v) => !v)}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              {showHint ? '收起提示' : '解题提示'}
            </button>
          </div>

          {!isAIConfigReady(aiConfig) && (
            <p className="text-xs text-slate-500">
              尚未配置外部 API Key 或本地模型；点击「AI 智能批改」可快速配置本地 Ollama / DeepSeek，也可直接查看参考解析后点击下方自评按钮收录错题。
            </p>
          )}
        </div>
      )}

      {/* Hint Box */}
      {showHint && (
        <div className="mt-3 rounded-md border border-amber-200 bg-amber-50/60 px-3.5 py-2.5 text-xs text-amber-950">
          <span className="font-semibold">破题提示：</span>
          <MarkdownMath content={exercise.hint} inline className="text-amber-950" />
        </div>
      )}

      {/* Objective Feedback */}
      {localFeedback && (
        <div
          className={`mt-3 flex items-center gap-2 rounded-md border px-3.5 py-2.5 text-xs font-medium ${
            attempt?.passed
              ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
              : 'border-rose-200 bg-rose-50/70 text-rose-900'
          }`}
        >
          {attempt?.passed ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <XCircle className="h-4 w-4 shrink-0 text-rose-600" />
          )}
          <span>{localFeedback}</span>
        </div>
      )}

      {/* AI Error */}
      {aiError && (
        <div className="mt-3 rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
          {aiError}
        </div>
      )}

      {/* AI Thinking Accordion & Grade Card */}
      {(thinkingText || latestGrade) && (
        <div className="mt-4 rounded-md border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
          {thinkingText && (
            <div className="rounded border border-slate-200 bg-white">
              <button
                type="button"
                aria-expanded={thinkingExpanded}
                onClick={() => setThinkingExpanded((v) => !v)}
                className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  {thinkingExpanded ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                  AI 批改思考过程（{thinkingText.length} 字）
                </span>
                <span className="text-[11px] text-slate-400">{aiGrading ? '实时推理中...' : '点击展开/收起'}</span>
              </button>
              {thinkingExpanded && (
                <div className="border-t border-slate-100 px-3 py-2.5 text-xs text-slate-600 bg-slate-50/50 max-h-56 overflow-y-auto">
                  <MarkdownMath content={thinkingText} compact />
                </div>
              )}
            </div>
          )}

          {latestGrade && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {latestGrade.passed ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-rose-600" />
                  )}
                  <span className="text-sm font-semibold text-slate-900">
                    {latestGrade.isLocalHeuristic ? '自评记录' : 'AI 批改得分'}：
                    <span className="font-mono tabular-nums ml-1">{latestGrade.score} / 100</span>
                  </span>
                </div>
                <span
                  className={`text-xs font-medium ${
                    latestGrade.passed ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {latestGrade.passed ? '已达到掌握线（≥75分）' : '低于 75 分 · 已自动收录至错题本'}
                </span>
              </div>

              <div className="text-xs leading-relaxed text-slate-700">
                <span className="font-semibold text-slate-900">核心诊断：</span>
                <MarkdownMath content={latestGrade.masteryGap} inline className="text-slate-700" />
              </div>

              {(latestGrade.strengths.length > 0 || latestGrade.weaknesses.length > 0) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                  {latestGrade.strengths.length > 0 && (
                    <div className="rounded border border-emerald-200/80 bg-emerald-50/40 p-2.5">
                      <div className="font-semibold text-emerald-900 mb-1">答对/亮点</div>
                      <ul className="list-disc pl-4 space-y-1 text-emerald-900/90">
                        {latestGrade.strengths.map((s, idx) => (
                          <li key={idx}>
                            <MarkdownMath content={s} inline className="text-emerald-900/90" />
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {latestGrade.weaknesses.length > 0 && (
                    <div className="rounded border border-rose-200/80 bg-rose-50/40 p-2.5">
                      <div className="font-semibold text-rose-900 mb-1">漏洞/待补强</div>
                      <ul className="list-disc pl-4 space-y-1 text-rose-900/90">
                        {latestGrade.weaknesses.map((w, idx) => (
                          <li key={idx}>
                            <MarkdownMath content={w} inline className="text-rose-900/90" />
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {latestGrade.idealAnswerSummary && (
                <div className="rounded border border-slate-200 bg-white p-2.5 text-xs">
                  <div className="font-semibold text-slate-800 mb-1">AI 提炼满分路径</div>
                  <MarkdownMath content={latestGrade.idealAnswerSummary} compact />
                </div>
              )}

              {latestGrade.suggestedNextStep && (
                <div className="text-xs leading-relaxed text-slate-600">
                  <span className="font-semibold text-slate-800">下一步巩固：</span>
                  <MarkdownMath content={latestGrade.suggestedNextStep} inline className="text-slate-600" />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Official Reference Solution & Manual Self-Grade for Subjective */}
      {showSolution && (
        <div className="mt-4 rounded-md border border-slate-200 bg-slate-50/60 p-4 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">参考解答与得分要点</div>
          <MarkdownMath content={exercise.referenceAnswer} compact />

          <div className="border-t border-slate-200/80 pt-2.5">
            <div className="text-xs font-semibold text-slate-700 mb-1.5">核心采分点检查：</div>
            <ul className="space-y-1 text-xs text-slate-600 list-disc pl-4">
              {exercise.rubricPoints.map((pt, i) => (
                <li key={i}>
                  <MarkdownMath content={pt} inline className="text-slate-600" />
                </li>
              ))}
            </ul>
          </div>

          {!isObjective && (
            <div className="border-t border-slate-200/80 pt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-slate-500">对照要点快速自评（将同步更新错题本与掌握度）：</span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleSelfGrade(95, '完全掌握')}
                  className="rounded border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                >
                  完全掌握 (95分)
                </button>
                <button
                  type="button"
                  onClick={() => handleSelfGrade(80, '基本过关')}
                  className="rounded border border-sky-300 bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-800 hover:bg-sky-100 cursor-pointer"
                >
                  基本过关 (80分)
                </button>
                <button
                  type="button"
                  onClick={() => handleSelfGrade(45, '存在漏洞·入错题本')}
                  className="rounded border border-rose-300 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-800 hover:bg-rose-100 cursor-pointer"
                >
                  没写出来 · 收入错题本
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </article>
  );
};
