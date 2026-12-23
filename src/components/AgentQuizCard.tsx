import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  Send,
  XCircle,
} from 'lucide-react';
import type { ImageAttachment } from '../types/learning';
import type { AgentQuizAttempt, AgentQuizPayload } from '../types/agent';
import { gradeAgentQuiz } from '../utils/agentTools';
import { MarkdownMath } from './MarkdownMath';
import { MathInputEditor } from './MathInputEditor';

interface AgentQuizCardProps {
  quiz: AgentQuizPayload;
  attempt?: AgentQuizAttempt;
  disabled?: boolean;
  onUpdateAttempt: (attempt: AgentQuizAttempt) => void;
  onSubmitToAgent: (quiz: AgentQuizPayload, attempt: AgentQuizAttempt) => void;
  onJumpToUnit?: (chapterId: string, unitId: string) => void;
}

export const AgentQuizCard: React.FC<AgentQuizCardProps> = ({
  quiz,
  attempt,
  disabled = false,
  onUpdateAttempt,
  onSubmitToAgent,
  onJumpToUnit,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>(attempt?.selectedOptionIds ?? []);
  const [textAnswer, setTextAnswer] = useState<string>(attempt?.textAnswer ?? '');
  const [answerImages, setAnswerImages] = useState<ImageAttachment[]>(attempt?.images ?? []);
  const [showHint, setShowHint] = useState(false);
  const [showExplanation, setShowExplanation] = useState(Boolean(attempt?.checked));

  const kindLabel =
    quiz.kind === 'choice'
      ? '单选题'
      : quiz.kind === 'multi'
        ? '多选题'
        : quiz.kind === 'numeric'
          ? '数值计算'
          : '推导简答';

  const handleToggleOption = (optId: string) => {
    if (quiz.kind === 'choice') {
      setSelectedIds([optId]);
    } else {
      setSelectedIds((prev) =>
        prev.includes(optId) ? prev.filter((id) => id !== optId) : [...prev, optId],
      );
    }
  };

  const handleCheck = () => {
    const result = gradeAgentQuiz(quiz, {
      selectedOptionIds: selectedIds,
      textAnswer: textAnswer.trim() || (answerImages.length > 0 ? '[已附手写推导图片]' : ''),
    });
    const nextAttempt: AgentQuizAttempt = {
      selectedOptionIds: quiz.kind === 'choice' || quiz.kind === 'multi' ? selectedIds : undefined,
      textAnswer: quiz.kind === 'numeric' || quiz.kind === 'short' ? textAnswer.trim() : undefined,
      images: quiz.kind === 'short' && answerImages.length > 0 ? answerImages : undefined,
      checked: true,
      correct: result.correct,
      feedback: result.feedback,
      submittedToAgent: attempt?.submittedToAgent ?? false,
      answeredAt: Date.now(),
    };
    onUpdateAttempt(nextAttempt);
    setShowExplanation(true);
  };

  const handleSendForCritique = () => {
    let currentAttempt = attempt;
    if (!currentAttempt?.checked) {
      const result = gradeAgentQuiz(quiz, {
        selectedOptionIds: selectedIds,
        textAnswer: textAnswer.trim() || (answerImages.length > 0 ? '[已附手写推导图片]' : ''),
      });
      currentAttempt = {
        selectedOptionIds:
          quiz.kind === 'choice' || quiz.kind === 'multi' ? selectedIds : undefined,
        textAnswer: quiz.kind === 'numeric' || quiz.kind === 'short' ? textAnswer.trim() : undefined,
        images: quiz.kind === 'short' && answerImages.length > 0 ? answerImages : undefined,
        checked: true,
        correct: result.correct,
        feedback: result.feedback,
        submittedToAgent: true,
        answeredAt: Date.now(),
      };
    } else {
      currentAttempt = {
        ...currentAttempt,
        images: quiz.kind === 'short' && answerImages.length > 0 ? answerImages : currentAttempt.images,
        submittedToAgent: true,
      };
    }
    onUpdateAttempt(currentAttempt);
    setShowExplanation(true);
    onSubmitToAgent(quiz, currentAttempt);
  };

  const canCheck =
    quiz.kind === 'choice' || quiz.kind === 'multi'
      ? selectedIds.length > 0
      : quiz.kind === 'short'
        ? textAnswer.trim().length > 0 || answerImages.length > 0
        : textAnswer.trim().length > 0;

  return (
    <div
      data-testid="agent-quiz-card"
      className="mt-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3"
    >
      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-800">
          <span className="font-mono text-sky-700">{quiz.chapterCode}</span>
          <span className="text-slate-300">·</span>
          <span>{quiz.title}</span>
          <span className="text-slate-300">·</span>
          <span className="text-slate-500 font-normal">{kindLabel}</span>
          {quiz.sourceLabel && (
            <span className="rounded border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[10px] font-medium text-sky-700">
              {quiz.sourceLabel}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {quiz.hint && (
            <button
              type="button"
              onClick={() => setShowHint((v) => !v)}
              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:border-amber-300 hover:text-amber-700 transition-colors cursor-pointer"
            >
              <Lightbulb className="h-3 w-3" />
              <span>{showHint ? '收起提示' : '解题提示'}</span>
            </button>
          )}
          {quiz.chapterId && quiz.unitId && onJumpToUnit && (
            <button
              type="button"
              onClick={() => onJumpToUnit(quiz.chapterId!, quiz.unitId!)}
              className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:border-sky-400 hover:text-sky-700 transition-colors cursor-pointer"
            >
              <BookOpen className="h-3 w-3" />
              <span>回本节精读</span>
            </button>
          )}
        </div>
      </div>

      {/* Prompt */}
      <div className="text-sm text-slate-900 leading-relaxed">
        <MarkdownMath content={quiz.prompt} />
      </div>

      {/* Hint disclosure */}
      {showHint && quiz.hint && (
        <div className="rounded-md border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
          <strong className="mr-1">思路提示：</strong>
          <MarkdownMath content={quiz.hint} inline />
        </div>
      )}

      {/* Interactive Inputs */}
      {(quiz.kind === 'choice' || quiz.kind === 'multi') && quiz.options && quiz.options.length > 0 && (
        <div className="space-y-1.5">
          {quiz.options.map((opt) => {
            const isSelected = selectedIds.includes(opt.id);
            const isExpected = Boolean(attempt?.checked && quiz.correctOptionIds?.includes(opt.id));
            const isWrongSelected = Boolean(attempt?.checked && isSelected && !isExpected);

            let cardStyle =
              'border-slate-200 bg-white text-slate-800 hover:border-sky-400 hover:bg-sky-50/40';
            if (isExpected) {
              cardStyle = 'border-emerald-300 bg-emerald-50/70 text-emerald-950';
            } else if (isWrongSelected) {
              cardStyle = 'border-rose-300 bg-rose-50/70 text-rose-950';
            } else if (isSelected) {
              cardStyle = 'border-sky-500 bg-sky-50/70 text-slate-950';
            }

            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleToggleOption(opt.id)}
                className={`flex w-full items-start gap-2.5 rounded-md border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${cardStyle}`}
              >
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-current/25 font-mono text-[11px] font-bold">
                  {opt.id}
                </span>
                <span className="flex-1 leading-relaxed">
                  <MarkdownMath content={opt.text} inline />
                </span>
              </button>
            );
          })}
        </div>
      )}

      {quiz.kind === 'numeric' && (
        <div className="flex items-center gap-2">
          <label htmlFor={`agent-quiz-num-${quiz.id}`} className="sr-only">
            输入数值答案
          </label>
          <input
            id={`agent-quiz-num-${quiz.id}`}
            type="text"
            value={textAnswer}
            onChange={(e) => setTextAnswer(e.target.value)}
            placeholder="输入计算数值（支持小数、分数如 3/4 或百分数）"
            className="flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
          />
          {quiz.unitLabel && (
            <span className="text-xs font-mono text-slate-500 shrink-0">{quiz.unitLabel}</span>
          )}
        </div>
      )}

      {quiz.kind === 'short' && (
        <MathInputEditor
          id={`agent-quiz-short-${quiz.id}`}
          rows={3}
          value={textAnswer}
          onChange={setTextAnswer}
          images={answerImages}
          onImagesChange={setAnswerImages}
          defaultPreview={false}
          placeholder="写下你的公式与推导步骤（支持 $...$ / $$...$$ 与 Ctrl+V 粘贴手写推导图），发给 Agent 导师点评..."
        />
      )}

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!canCheck}
            onClick={handleCheck}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>{attempt?.checked ? '重新核对' : '核对答案'}</span>
          </button>

          <button
            type="button"
            disabled={disabled || !canCheck}
            onClick={handleSendForCritique}
            className="inline-flex items-center gap-1.5 rounded-md border border-sky-300 bg-sky-50/70 px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100/80 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            <span>
              {attempt?.submittedToAgent ? '再次发给 Agent 追问' : '发给 Agent 点评并追问'}
            </span>
          </button>
        </div>

        {attempt?.checked && (
          <button
            type="button"
            onClick={() => setShowExplanation((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <span>{showExplanation ? '收起解析' : '查看参考解析'}</span>
            {showExplanation ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        )}
      </div>

      {/* Feedback & Reference Explanation */}
      {attempt?.checked && (
        <div
          className={`rounded-md border px-3 py-2.5 text-xs space-y-2 ${
            attempt.correct === true
              ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
              : attempt.correct === false
                ? 'border-rose-200 bg-rose-50/70 text-rose-950'
                : 'border-sky-200 bg-sky-50/70 text-sky-950'
          }`}
        >
          <div className="flex items-start gap-2 font-medium">
            {attempt.correct === true ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
            ) : attempt.correct === false ? (
              <XCircle className="h-4 w-4 text-rose-700 shrink-0 mt-0.5" />
            ) : (
              <Lightbulb className="h-4 w-4 text-sky-700 shrink-0 mt-0.5" />
            )}
            <span>{attempt.feedback}</span>
          </div>

          {showExplanation && (
            <div className="border-t border-current/15 pt-2 text-slate-800 space-y-1.5">
              {quiz.explanation.trim() === quiz.referenceAnswer.trim() ? (
                <>
                  <div className="font-semibold text-[11px] text-slate-600">
                    {quiz.teacherQuestionNumber ? '精校参考答案与解析' : '参考答案与解析'}
                  </div>
                  <div className="leading-relaxed">
                    <MarkdownMath content={quiz.explanation} />
                  </div>
                </>
              ) : (
                <>
                  <div className="font-semibold text-[11px] text-slate-600 flex flex-wrap items-baseline gap-1">
                    <span>参考答案：</span>
                    <span className="font-normal text-slate-900">
                      <MarkdownMath content={quiz.referenceAnswer} inline />
                    </span>
                  </div>
                  <div className="leading-relaxed">
                    <MarkdownMath content={quiz.explanation} />
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
