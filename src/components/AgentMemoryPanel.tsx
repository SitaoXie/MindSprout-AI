import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  BookOpen,
  Check,
  CheckCircle2,
  Compass,
  Edit3,
  Layers,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  Sigma,
  Sparkles,
  Target,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  AgentContextBudget,
  AgentLearnerProfile,
  AgentMemorySummary,
} from '../types/agent';
import { MIN_COMPACT_ROUNDS } from '../utils/agentMemory';

interface GlobalSnapshotStats {
  completedUnits: number;
  totalUnits: number;
  activeMistakes: number;
  dueCards: number;
  masteredFormulas: number;
  totalFormulas: number;
  topWeakChapterCode?: string;
  topWeakChapterTitle?: string;
}

interface AgentMemoryPanelProps {
  memorySummary: AgentMemorySummary | null;
  learnerProfile: AgentLearnerProfile | null;
  budget: AgentContextBudget;
  autoCompact: boolean;
  isCompacting: boolean;
  isRunning?: boolean;
  canManualCompact: boolean;
  snapshot: GlobalSnapshotStats;
  onToggleAutoCompact: () => void;
  onChangeCompactionRounds: (patch: { thresholdRounds?: number; keepRecentRounds?: number }) => void;
  onCompactNow: () => void;
  onUpdateMemory: (next: AgentMemorySummary) => void;
  onClearMemory: () => void;
  onEvaluateLearnerProfile: () => void;
  onUpdateLearnerProfile: (next: AgentLearnerProfile) => void;
  onClearLearnerProfile: () => void;
  onQuickPrompt: (prompt: string) => void;
}

export const AgentMemoryPanel: React.FC<AgentMemoryPanelProps> = ({
  memorySummary,
  learnerProfile,
  budget,
  autoCompact,
  isCompacting,
  isRunning = false,
  canManualCompact,
  snapshot,
  onToggleAutoCompact,
  onChangeCompactionRounds,
  onCompactNow,
  onUpdateMemory,
  onClearMemory,
  onEvaluateLearnerProfile,
  onUpdateLearnerProfile,
  onClearLearnerProfile,
  onQuickPrompt,
}) => {
  const [editing, setEditing] = useState(false);
  const [draftNarrative, setDraftNarrative] = useState('');
  const [draftNextPlan, setDraftNextPlan] = useState('');
  const [draftWeakText, setDraftWeakText] = useState('');
  const [draftMasteredText, setDraftMasteredText] = useState('');
  const [editingProfile, setEditingProfile] = useState(false);
  const [draftProgressSummary, setDraftProgressSummary] = useState('');
  const [draftKnownText, setDraftKnownText] = useState('');
  const [draftProfileWeakText, setDraftProfileWeakText] = useState('');
  const [draftUnlearnedText, setDraftUnlearnedText] = useState('');
  const [draftRecsText, setDraftRecsText] = useState('');
  const [thresholdInput, setThresholdInput] = useState(String(budget.thresholdRounds));
  const [keepInput, setKeepInput] = useState(String(budget.keepRecentRounds));

  useEffect(() => {
    setThresholdInput(String(budget.thresholdRounds));
  }, [budget.thresholdRounds]);

  useEffect(() => {
    setKeepInput(String(budget.keepRecentRounds));
  }, [budget.keepRecentRounds]);

  const commitThresholdInput = () => {
    const parsed = Number.parseInt(thresholdInput, 10);
    if (Number.isFinite(parsed) && parsed >= MIN_COMPACT_ROUNDS) {
      onChangeCompactionRounds({ thresholdRounds: parsed });
    } else if (Number.isFinite(parsed)) {
      onChangeCompactionRounds({ thresholdRounds: MIN_COMPACT_ROUNDS });
      setThresholdInput(String(MIN_COMPACT_ROUNDS));
    } else {
      setThresholdInput(String(budget.thresholdRounds));
    }
  };

  const commitKeepInput = () => {
    const parsed = Number.parseInt(keepInput, 10);
    if (Number.isFinite(parsed) && parsed >= 1) {
      const safe = Math.min(budget.thresholdRounds - 1, parsed);
      onChangeCompactionRounds({ keepRecentRounds: safe });
      setKeepInput(String(safe));
    } else if (Number.isFinite(parsed)) {
      onChangeCompactionRounds({ keepRecentRounds: 1 });
      setKeepInput('1');
    } else {
      setKeepInput(String(budget.keepRecentRounds));
    }
  };

  const startEditing = () => {
    setDraftNarrative(memorySummary?.narrative ?? '');
    setDraftNextPlan(memorySummary?.nextPlan ?? '');
    setDraftWeakText((memorySummary?.weakPoints ?? []).join('\n'));
    setDraftMasteredText((memorySummary?.masteredPoints ?? []).join('\n'));
    setEditing(true);
  };

  const handleSaveEdit = () => {
    const parseLines = (raw: string) =>
      raw
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

    const next: AgentMemorySummary = {
      coveredTopics: memorySummary?.coveredTopics ?? [],
      masteredPoints: parseLines(draftMasteredText),
      weakPoints: parseLines(draftWeakText),
      quizHistory: memorySummary?.quizHistory ?? [],
      nextPlan: draftNextPlan.trim() || '继续基于当前薄弱点出题训练。',
      narrative: draftNarrative.trim() || '手动维护的长期教学记忆摘要。',
      compactedMessageCount: memorySummary?.compactedMessageCount ?? budget.compactedMessages,
      updatedAt: Date.now(),
      version: (memorySummary?.version ?? 0) + 1,
      source: 'manual',
    };
    onUpdateMemory(next);
    setEditing(false);
  };

  const startEditingProfile = () => {
    setDraftProgressSummary(learnerProfile?.progressSummary ?? '');
    setDraftKnownText((learnerProfile?.knownPoints ?? []).join('\n'));
    setDraftProfileWeakText((learnerProfile?.weakPoints ?? []).join('\n'));
    setDraftUnlearnedText((learnerProfile?.unlearnedPoints ?? []).join('\n'));
    setDraftRecsText((learnerProfile?.studyRecommendations ?? []).join('\n'));
    setEditingProfile(true);
  };

  const handleSaveProfileEdit = () => {
    const parseLines = (raw: string) =>
      raw
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

    const next: AgentLearnerProfile = {
      progressSummary: draftProgressSummary.trim() || '手动维护的跨会话学习进度评估。',
      knownPoints: parseLines(draftKnownText),
      weakPoints: parseLines(draftProfileWeakText),
      unlearnedPoints: parseLines(draftUnlearnedText),
      studyRecommendations: parseLines(draftRecsText),
      updatedAt: Date.now(),
      version: (learnerProfile?.version ?? 0) + 1,
      source: 'manual',
    };
    onUpdateLearnerProfile(next);
    setEditingProfile(false);
  };

  const usageBarColor =
    budget.usagePct >= 90
      ? 'bg-amber-600'
      : budget.usagePct >= 65
        ? 'bg-sky-600'
        : 'bg-slate-700';

  return (
    <aside
      aria-label="长期教学记忆与上下文压缩面板"
      className="space-y-4"
    >
      {/* Card 0: Cross-Session Long-Term Learner Profile Memory */}
      <section
        data-testid="agent-learner-profile-card"
        className="rounded-lg border border-slate-200 bg-white p-4 space-y-3"
      >
        <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div>
            <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <UserCheck className="h-4 w-4 text-sky-700" />
              <span>长期学情画像记忆（跨会话）</span>
            </h3>
            {learnerProfile ? (
              <div className="mt-0.5 text-[11px] text-slate-500 font-mono">
                v{learnerProfile.version} ·{' '}
                {learnerProfile.source === 'agent'
                  ? 'AI 导师评估'
                  : learnerProfile.source === 'manual'
                    ? '手动校准'
                    : '本地诊断'}
              </div>
            ) : (
              <div className="mt-0.5 text-[11px] text-slate-500">
                跨会话持久记住进度、已知、薄弱与未学内容
              </div>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={isRunning}
              onClick={onEvaluateLearnerProfile}
              aria-label="评估学情并更新长期画像记忆"
              className="inline-flex items-center gap-1 rounded border border-sky-200 bg-sky-50 px-2 py-1 text-[11px] font-semibold text-sky-800 hover:bg-sky-100 disabled:opacity-40 transition-colors cursor-pointer"
              title="让 AI 导师全面评估你的学习进度、薄弱点、未学点与已知内容，并写入长期记忆"
            >
              <Sparkles className="h-3 w-3" />
              <span>AI 评估更新</span>
            </button>
            {!editingProfile && (
              <button
                type="button"
                aria-label="编辑长期学情画像"
                onClick={startEditingProfile}
                className="rounded border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-sky-400 hover:text-sky-700 transition-colors cursor-pointer"
                title="手动编辑长期学情画像"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
            )}
            {learnerProfile && !editingProfile && (
              <button
                type="button"
                aria-label="清空长期学情画像"
                onClick={onClearLearnerProfile}
                className="rounded border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-rose-300 hover:text-rose-700 transition-colors cursor-pointer"
                title="清空跨会话长期学情画像"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {editingProfile ? (
          <div className="space-y-2.5 text-xs">
            <div>
              <label htmlFor="profile-progress" className="block font-semibold text-slate-700 mb-1">
                学习进度评估
              </label>
              <textarea
                id="profile-progress"
                rows={2}
                value={draftProgressSummary}
                onChange={(e) => setDraftProgressSummary(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white p-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="profile-known" className="block font-semibold text-slate-700 mb-1">
                已知 / 已掌握内容（每行一条）
              </label>
              <textarea
                id="profile-known"
                rows={2}
                value={draftKnownText}
                onChange={(e) => setDraftKnownText(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white p-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="profile-weak" className="block font-semibold text-slate-700 mb-1">
                薄弱点与易错坑（每行一条）
              </label>
              <textarea
                id="profile-weak"
                rows={2}
                value={draftProfileWeakText}
                onChange={(e) => setDraftProfileWeakText(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white p-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="profile-unlearned" className="block font-semibold text-slate-700 mb-1">
                尚未学习 / 知识盲区（每行一条）
              </label>
              <textarea
                id="profile-unlearned"
                rows={2}
                value={draftUnlearnedText}
                onChange={(e) => setDraftUnlearnedText(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white p-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="profile-recs" className="block font-semibold text-slate-700 mb-1">
                下一阶段建议（每行一条）
              </label>
              <textarea
                id="profile-recs"
                rows={2}
                value={draftRecsText}
                onChange={(e) => setDraftRecsText(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white p-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingProfile(false)}
                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <X className="h-3 w-3" />
                取消
              </button>
              <button
                type="button"
                onClick={handleSaveProfileEdit}
                className="inline-flex items-center gap-1 rounded bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer"
              >
                <Check className="h-3 w-3" />
                保存画像
              </button>
            </div>
          </div>
        ) : !learnerProfile ? (
          <div className="rounded-md border border-dashed border-slate-200 bg-slate-50/60 p-3 text-xs text-slate-500 space-y-2 leading-relaxed">
            <p>
              AI 导师可综合你的章节进度、错题本、公式串记、老师题库与对话表现，将<strong>学习进度、已知内容、薄弱点与未学点</strong>写入跨会话长期记忆，新建对话也不会忘记。
            </p>
            <button
              type="button"
              disabled={isRunning}
              onClick={onEvaluateLearnerProfile}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-40 transition-colors cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>立即评估并生成长期画像</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2.5 text-xs">
            <p className="rounded-md border border-sky-200 bg-sky-50/60 px-3 py-2 text-slate-800 leading-relaxed">
              {learnerProfile.progressSummary}
            </p>

            {learnerProfile.knownPoints.length > 0 && (
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>已知 / 已掌握（{learnerProfile.knownPoints.length}）</span>
                </div>
                <ul className="space-y-1 text-slate-700">
                  {learnerProfile.knownPoints.slice(0, 4).map((pt, i) => (
                    <li
                      key={i}
                      className="leading-snug pl-3 relative before:content-['·'] before:absolute before:left-0 before:font-bold before:text-emerald-600"
                    >
                      {pt}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {learnerProfile.weakPoints.length > 0 && (
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-rose-700">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>薄弱点与易错坑（{learnerProfile.weakPoints.length}）</span>
                </div>
                <ul className="space-y-1 text-slate-700">
                  {learnerProfile.weakPoints.slice(0, 4).map((pt, i) => (
                    <li
                      key={i}
                      className="leading-snug pl-3 relative before:content-['·'] before:absolute before:left-0 before:font-bold before:text-rose-600"
                    >
                      {pt}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {learnerProfile.unlearnedPoints.length > 0 && (
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-slate-700">
                  <Compass className="h-3.5 w-3.5 text-amber-700" />
                  <span>尚未学习 / 盲区（{learnerProfile.unlearnedPoints.length}）</span>
                </div>
                <ul className="space-y-1 text-slate-600">
                  {learnerProfile.unlearnedPoints.slice(0, 4).map((pt, i) => (
                    <li
                      key={i}
                      className="leading-snug pl-3 relative before:content-['·'] before:absolute before:left-0 before:font-bold before:text-amber-600"
                    >
                      {pt}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {learnerProfile.studyRecommendations.length > 0 && (
              <div className="rounded-md border border-slate-200 bg-slate-50/70 px-3 py-2 space-y-1">
                <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                  <Target className="h-3 w-3 text-sky-700" />
                  <span>下一阶段建议</span>
                </div>
                <ul className="space-y-0.5 text-slate-800 leading-snug">
                  {learnerProfile.studyRecommendations.slice(0, 3).map((rec, i) => (
                    <li key={i}>{i + 1}. {rec}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Card 1: Context Window Budget & Compaction Controls */}
      <section className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <Archive className="h-4 w-4 text-sky-700" />
            <span>轨迹长度与记忆压缩</span>
          </div>
          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
            约 {budget.estimatedTotalPromptTokens.toLocaleString()} tok
          </span>
        </div>

        {/* Context meter bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-slate-600">
            <span>
              未压缩轨迹{' '}
              <strong className="font-mono text-slate-900">{budget.activeRounds}</strong> /{' '}
              <span className="font-mono">{budget.thresholdRounds}</span> 轮
              <span className="text-slate-400 ml-1">({budget.activeMessages} 条)</span>
            </span>
            <span>
              已折叠 <strong className="font-mono text-sky-700">{budget.compactedRounds}</strong> 轮
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-sm bg-slate-100">
            <div
              className={`h-full transition-all duration-300 ${usageBarColor}`}
              style={{ width: `${Math.max(4, budget.usagePct)}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-500 leading-snug">
            {autoCompact ? (
              <>
                仅按轮次触发（不设上限，适配 1M 长上下文）：每满{' '}
                <strong className="font-mono text-slate-700">{budget.thresholdRounds}</strong>{' '}
                轮自动压缩，保留最近{' '}
                <strong className="font-mono text-slate-700">{budget.keepRecentRounds}</strong> 轮。
              </>
            ) : (
              '已关闭自动压缩：对话将完整保留上下文，仅在你点击「立即总结压缩」时归档。'
            )}
          </p>
        </div>

        {/* Adjustable Compaction Rounds Controls (no upper cap) */}
        <div className="grid grid-cols-2 gap-2 pt-1.5 border-t border-slate-100">
          <div className="rounded-md border border-slate-200 bg-slate-50/70 px-2.5 py-2 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-medium text-slate-600">
              <span>触发压缩轮次</span>
              <span className="font-mono text-[10px] text-slate-400">无上限</span>
            </div>
            <div className="flex items-center justify-between gap-1">
              <button
                type="button"
                aria-label="减少触发压缩轮次"
                disabled={budget.thresholdRounds <= MIN_COMPACT_ROUNDS}
                onClick={() =>
                  onChangeCompactionRounds({ thresholdRounds: budget.thresholdRounds - 1 })
                }
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-slate-300 bg-white text-slate-700 hover:border-sky-500 hover:text-sky-700 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              >
                <Minus className="h-3 w-3" />
              </button>
              <div className="flex items-center gap-0.5 min-w-0">
                <input
                  type="number"
                  inputMode="numeric"
                  min={MIN_COMPACT_ROUNDS}
                  step={1}
                  aria-label="触发压缩轮次数值"
                  data-testid="compact-threshold-rounds"
                  value={thresholdInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    setThresholdInput(val);
                    const parsed = Number.parseInt(val, 10);
                    if (Number.isFinite(parsed) && parsed >= MIN_COMPACT_ROUNDS) {
                      onChangeCompactionRounds({ thresholdRounds: parsed });
                    }
                  }}
                  onBlur={commitThresholdInput}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.currentTarget.blur();
                    }
                  }}
                  className="w-12 rounded border border-slate-300 bg-white px-1 py-0.5 text-center font-mono text-xs font-bold text-slate-900 tabular-nums focus:border-sky-600 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <span className="text-[11px] text-slate-500 shrink-0">轮</span>
              </div>
              <button
                type="button"
                aria-label="增加触发压缩轮次"
                onClick={() =>
                  onChangeCompactionRounds({ thresholdRounds: budget.thresholdRounds + 1 })
                }
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-slate-300 bg-white text-slate-700 hover:border-sky-500 hover:text-sky-700 cursor-pointer"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          </div>

          <div className="rounded-md border border-slate-200 bg-slate-50/70 px-2.5 py-2 space-y-1">
            <div className="text-[11px] font-medium text-slate-600">保留最近轮次</div>
            <div className="flex items-center justify-between gap-1">
              <button
                type="button"
                aria-label="减少保留最近轮次"
                disabled={budget.keepRecentRounds <= 1}
                onClick={() =>
                  onChangeCompactionRounds({ keepRecentRounds: budget.keepRecentRounds - 1 })
                }
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-slate-300 bg-white text-slate-700 hover:border-sky-500 hover:text-sky-700 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              >
                <Minus className="h-3 w-3" />
              </button>
              <div className="flex items-center gap-0.5 min-w-0">
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={budget.thresholdRounds - 1}
                  step={1}
                  aria-label="保留最近轮次数值"
                  data-testid="compact-keep-rounds"
                  value={keepInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    setKeepInput(val);
                    const parsed = Number.parseInt(val, 10);
                    if (
                      Number.isFinite(parsed) &&
                      parsed >= 1 &&
                      parsed < budget.thresholdRounds
                    ) {
                      onChangeCompactionRounds({ keepRecentRounds: parsed });
                    }
                  }}
                  onBlur={commitKeepInput}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.currentTarget.blur();
                    }
                  }}
                  className="w-12 rounded border border-slate-300 bg-white px-1 py-0.5 text-center font-mono text-xs font-bold text-slate-900 tabular-nums focus:border-sky-600 focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
                <span className="text-[11px] text-slate-500 shrink-0">轮</span>
              </div>
              <button
                type="button"
                aria-label="增加保留最近轮次"
                disabled={budget.keepRecentRounds >= budget.thresholdRounds - 1}
                onClick={() =>
                  onChangeCompactionRounds({ keepRecentRounds: budget.keepRecentRounds + 1 })
                }
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-slate-300 bg-white text-slate-700 hover:border-sky-500 hover:text-sky-700 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              >
                <Plus className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={autoCompact}
              onChange={onToggleAutoCompact}
              className="h-3.5 w-3.5 rounded border-slate-300 text-sky-700 focus:ring-sky-600 cursor-pointer"
            />
            <span>自动总结压缩</span>
          </label>

          <button
            type="button"
            disabled={isCompacting || !canManualCompact}
            onClick={onCompactNow}
            title={
              canManualCompact
                ? `立即压缩更早轨迹，并按设定保留最近 ${budget.keepRecentRounds} 轮原文`
                : `当前未压缩轨迹未超过「保留最近 ${budget.keepRecentRounds} 轮」，可调小保留轮次后再压缩`
            }
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            {isCompacting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span>{isCompacting ? '正在压缩...' : '立即总结压缩'}</span>
          </button>
        </div>
      </section>

      {/* Card 2: Structured Pedagogical Memory Summary */}
      <section
        data-testid="agent-memory-card"
        className="rounded-lg border border-slate-200 bg-white p-4 space-y-3"
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div>
            <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Layers className="h-4 w-4 text-sky-700" />
              <span>长期教学记忆卡</span>
            </h3>
            {memorySummary && (
              <div className="mt-0.5 text-[11px] text-slate-500 font-mono">
                v{memorySummary.version} · 已吸收 {memorySummary.compactedMessageCount} 条轨迹 ·{' '}
                {memorySummary.source === 'model'
                  ? '模型总结'
                  : memorySummary.source === 'manual'
                    ? '手动校准'
                    : '本地提炼'}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1">
            {!editing && (
              <button
                type="button"
                aria-label="编辑长期记忆"
                onClick={startEditing}
                className="rounded border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-sky-400 hover:text-sky-700 transition-colors cursor-pointer"
                title="手动编辑/校准记忆"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
            )}
            {memorySummary && !editing && (
              <button
                type="button"
                aria-label="清空长期记忆"
                onClick={onClearMemory}
                className="rounded border border-slate-200 bg-white p-1.5 text-slate-500 hover:border-rose-300 hover:text-rose-700 transition-colors cursor-pointer"
                title="清空当前记忆摘要"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {editing ? (
          <div className="space-y-2.5 text-xs">
            <div>
              <label htmlFor="mem-narrative" className="block font-semibold text-slate-700 mb-1">
                精炼教学脉络
              </label>
              <textarea
                id="mem-narrative"
                rows={3}
                value={draftNarrative}
                onChange={(e) => setDraftNarrative(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white p-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="mem-weak" className="block font-semibold text-slate-700 mb-1">
                暴露薄弱点（每行一条）
              </label>
              <textarea
                id="mem-weak"
                rows={3}
                value={draftWeakText}
                onChange={(e) => setDraftWeakText(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white p-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="mem-mastered" className="block font-semibold text-slate-700 mb-1">
                已确认掌握（每行一条）
              </label>
              <textarea
                id="mem-mastered"
                rows={2}
                value={draftMasteredText}
                onChange={(e) => setDraftMasteredText(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white p-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="mem-next" className="block font-semibold text-slate-700 mb-1">
                下一步教学计划
              </label>
              <input
                id="mem-next"
                type="text"
                value={draftNextPlan}
                onChange={(e) => setDraftNextPlan(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <X className="h-3 w-3" />
                取消
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="inline-flex items-center gap-1 rounded bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer"
              >
                <Check className="h-3 w-3" />
                保存记忆
              </button>
            </div>
          </div>
        ) : !memorySummary ? (
          <div className="rounded-md border border-dashed border-slate-200 bg-slate-50/60 p-3.5 text-xs text-slate-500 leading-relaxed">
            尚未生成长期记忆摘要。未压缩轨迹超过「保留最近{' '}
            <span className="font-mono font-semibold text-slate-700">{budget.keepRecentRounds}</span>{' '}
            轮」后可点击上方「立即总结压缩」（会严格保留最近 {budget.keepRecentRounds} 轮原文），或在达到{' '}
            <span className="font-mono font-semibold text-slate-700">{budget.thresholdRounds}</span>{' '}
            轮时自动压缩，此处将沉淀你的掌握地图、薄弱易错点与后续教学计划。
          </div>
        ) : (
          <div className="space-y-3 text-xs">
            <p className="rounded-md border border-sky-200 bg-sky-50/60 px-3 py-2 text-slate-800 leading-relaxed">
              {memorySummary.narrative}
            </p>

            {memorySummary.weakPoints.length > 0 && (
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-rose-700">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>暴露薄弱点与易错坑</span>
                </div>
                <ul className="space-y-1 text-slate-700">
                  {memorySummary.weakPoints.map((pt, i) => (
                    <li key={i} className="leading-snug pl-3 relative before:content-['·'] before:absolute before:left-0 before:font-bold before:text-rose-600">
                      {pt}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {memorySummary.masteredPoints.length > 0 && (
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>已确认掌握</span>
                </div>
                <ul className="space-y-1 text-slate-700">
                  {memorySummary.masteredPoints.map((pt, i) => (
                    <li key={i} className="leading-snug pl-3 relative before:content-['·'] before:absolute before:left-0 before:font-bold before:text-emerald-600">
                      {pt}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {memorySummary.quizHistory.length > 0 && (
              <div className="space-y-1">
                <div className="font-semibold text-slate-700">已出题表现</div>
                <ul className="space-y-1 text-slate-600 font-mono text-[11px]">
                  {memorySummary.quizHistory.map((item, i) => (
                    <li key={i} className="leading-snug">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {memorySummary.nextPlan && (
              <div className="rounded-md border border-slate-200 bg-slate-50/70 px-3 py-2">
                <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-600 mb-0.5">
                  <Target className="h-3 w-3 text-sky-700" />
                  <span>下一步教学计划</span>
                </div>
                <div className="text-slate-800 leading-snug">{memorySummary.nextPlan}</div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Card 3: Global Learning Snapshot (Direct data backing Agent tools) */}
      <section className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
        <div className="text-xs font-bold text-slate-900">Agent 可实时调取的全局数据</div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
            <div className="flex items-center gap-1 text-[11px] text-slate-500">
              <BookOpen className="h-3 w-3" />
              <span>微单元进度</span>
            </div>
            <div className="mt-1 font-mono text-sm font-bold text-slate-900 tabular-nums">
              {snapshot.completedUnits} / {snapshot.totalUnits}
            </div>
          </div>

          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
            <div className="flex items-center gap-1 text-[11px] text-slate-500">
              <AlertTriangle className="h-3 w-3 text-rose-600" />
              <span>活跃错题</span>
            </div>
            <div className="mt-1 font-mono text-sm font-bold text-rose-700 tabular-nums">
              {snapshot.activeMistakes} 道
            </div>
          </div>

          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
            <div className="flex items-center gap-1 text-[11px] text-slate-500">
              <Sigma className="h-3 w-3 text-sky-700" />
              <span>公式串记</span>
            </div>
            <div className="mt-1 font-mono text-sm font-bold text-slate-900 tabular-nums">
              {snapshot.masteredFormulas} / {snapshot.totalFormulas}
            </div>
          </div>

          <div className="rounded-md border border-slate-200 bg-slate-50/70 p-2.5">
            <div className="flex items-center gap-1 text-[11px] text-slate-500">
              <Target className="h-3 w-3 text-amber-700" />
              <span>到期复习卡</span>
            </div>
            <div className="mt-1 font-mono text-sm font-bold text-amber-700 tabular-nums">
              {snapshot.dueCards} 张
            </div>
          </div>
        </div>

        {snapshot.topWeakChapterCode && (
          <button
            type="button"
            onClick={() =>
              onQuickPrompt(
                `请先调用工具查看我在 ${snapshot.topWeakChapterCode}（${snapshot.topWeakChapterTitle}）的掌握情况与薄弱公式，然后出一道互动题考我。`,
              )
            }
            className="w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs text-slate-700 hover:border-sky-400 hover:text-sky-800 transition-colors cursor-pointer"
          >
            优先靶向突破：<strong className="font-mono text-sky-700">{snapshot.topWeakChapterCode}</strong>{' '}
            {snapshot.topWeakChapterTitle} →
          </button>
        )}
      </section>
    </aside>
  );
};
