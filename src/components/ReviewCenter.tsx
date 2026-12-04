import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  Layers,
  PenTool,
  RotateCcw,
} from 'lucide-react';
import type {
  AIConfig,
  AIGradeResult,
  Chapter,
  Exercise,
  LearningState,
  ReviewCard,
  ReviewQuality,
  ReviewReminderSettings,
} from '../types/learning';
import {
  buildDueReminderSummary,
  buildForgettingCurvePoints,
  estimateRetention,
  findAttachedExercisesForReviewCard,
  formatCountdownLabel,
  formatIntervalLabel,
  getDueReviewCards,
  scheduleReview,
} from '../utils/srs';
import { MarkdownMath } from './MarkdownMath';
import { ExerciseCard } from './ExerciseCard';

interface ReviewCenterProps {
  chapters: Chapter[];
  state: LearningState;
  aiConfig: AIConfig;
  nowMs: number;
  reminderSettings: ReviewReminderSettings;
  onUpdateReminderSettings: (next: ReviewReminderSettings) => void;
  onRateCard: (cardId: string, quality: ReviewQuality) => void;
  onExerciseOutcome: (params: {
    exercise: Exercise;
    userAnswer: string;
    score: number;
    aiFeedback?: AIGradeResult;
  }) => void;
  onAskAI: (prompt: string, contextLabel: string) => void;
  onOpenAIConfig: () => void;
  onSeedQuickDeck: () => void;
  onJumpToChapter: (chapterId: string, unitId?: string) => void;
}

export const ReviewCenter: React.FC<ReviewCenterProps> = ({
  chapters,
  state,
  aiConfig,
  nowMs,
  reminderSettings,
  onUpdateReminderSettings,
  onRateCard,
  onExerciseOutcome,
  onAskAI,
  onOpenAIConfig,
  onSeedQuickDeck,
  onJumpToChapter,
}) => {
  const [revealed, setRevealed] = useState(false);
  const [practiceEarlyCardId, setPracticeEarlyCardId] = useState<string | null>(null);
  const [showAttachedExercise, setShowAttachedExercise] = useState(true);
  const [activeAttachedIdx, setActiveAttachedIdx] = useState(0);
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);

  const allCards = useMemo(() => Object.values(state.reviewCards), [state.reviewCards]);
  const dueCards = useMemo(() => getDueReviewCards(state.reviewCards, nowMs), [state.reviewCards, nowMs]);
  const dueSummary = useMemo(
    () => buildDueReminderSummary(state.reviewCards, state.mistakes, nowMs),
    [state.reviewCards, state.mistakes, nowMs],
  );

  const activeCard: ReviewCard | undefined = useMemo(() => {
    if (practiceEarlyCardId && state.reviewCards[practiceEarlyCardId]) {
      return state.reviewCards[practiceEarlyCardId];
    }
    return dueCards[0];
  }, [dueCards, practiceEarlyCardId, state.reviewCards]);

  const attachedExercises = useMemo(() => {
    if (!activeCard) return [];
    return findAttachedExercisesForReviewCard(activeCard, chapters, state, 2);
  }, [activeCard, chapters, state]);

  useEffect(() => {
    setActiveAttachedIdx(0);
    setShowAttachedExercise(true);
  }, [activeCard?.id]);

  // Average stability for forgetting-curve visualization
  const avgStability = useMemo(() => {
    if (allCards.length === 0) return 3.2;
    const sum = allCards.reduce((acc, c) => acc + Math.max(0.5, c.intervalDays / 0.33), 0);
    return Number((sum / allCards.length).toFixed(2));
  }, [allCards]);

  const curvePts = useMemo(() => buildForgettingCurvePoints(avgStability, 14, 28), [avgStability]);
  const reviewedCurvePts = useMemo(() => buildForgettingCurvePoints(avgStability * 2.2, 14, 28), [avgStability]);

  const chapterCodeMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of chapters) map.set(c.id, c.code);
    return map;
  }, [chapters]);

  const handleRate = (quality: ReviewQuality) => {
    if (!activeCard) return;
    onRateCard(activeCard.id, quality);
    setRevealed(false);
    setPracticeEarlyCardId(null);
  };

  const handleToggleBrowserNotification = async () => {
    setNotifFeedback(null);
    if (reminderSettings.browserNotification) {
      onUpdateReminderSettings({ ...reminderSettings, browserNotification: false });
      return;
    }

    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifFeedback('当前浏览器环境不支持桌面通知，已保留页内顶部到期提醒条。');
      return;
    }

    if (Notification.permission === 'granted') {
      onUpdateReminderSettings({ ...reminderSettings, enabled: true, browserNotification: true });
      setNotifFeedback('桌面到期提醒已开启。');
      return;
    }

    if (Notification.permission === 'denied') {
      setNotifFeedback('浏览器已拦截通知权限，请在地址栏权限设置中允许，或使用页内到期提醒。');
      return;
    }

    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        onUpdateReminderSettings({ ...reminderSettings, enabled: true, browserNotification: true });
        setNotifFeedback('桌面到期提醒已授权开启。');
      } else {
        setNotifFeedback('未授予桌面通知权限，将继续通过页内顶部横幅提醒你。');
      }
    } catch {
      setNotifFeedback('当前嵌入式窗口限制了系统通知权限，已自动保持页内到期提醒开启。');
    }
  };

  // SVG coordinates for forgetting curve
  const width = 460;
  const height = 185;
  const padL = 42;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const toX = (day: number) => padL + (day / 14) * plotW;
  const toY = (r: number) => padT + (1 - r) * plotH;

  const toPath = (pts: { day: number; retention: number }[]) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${toX(p.day).toFixed(1)},${toY(p.retention).toFixed(1)}`).join(' ');

  const currentAttached = attachedExercises[activeAttachedIdx] ?? attachedExercises[0];

  return (
    <div className="mx-auto max-w-[1160px] px-4 sm:px-6 py-6 space-y-6">
      {/* Header & Summary Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-sky-700">
              SM-2 间隔重复 × 艾宾浩斯遗忘曲线
            </div>
            <h1 className="mt-1 font-editorial text-2xl font-bold text-slate-950">记忆巩固与带题复习</h1>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              在记忆保持率跌破 72% 临界线前触发到期提醒，且每张复习卡自动携带对应的错题或闭卷小练习，杜绝“看懂答案就以为记住”。
            </p>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3">
              <div className="text-[11px] text-amber-800">当前到期</div>
              <div className="font-mono text-xl font-bold tabular-nums text-amber-950">{dueCards.length}</div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="text-[11px] text-slate-600">复习池总数</div>
              <div className="font-mono text-xl font-bold tabular-nums text-slate-900">{allCards.length}</div>
            </div>
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
              <div className="text-[11px] text-emerald-800">连续学习</div>
              <div className="font-mono text-xl font-bold tabular-nums text-emerald-950">{state.studyStreakDays} 天</div>
            </div>
          </div>
        </div>

        {/* Forgetting Curve Visualizer */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h2 className="text-sm font-semibold text-slate-900">当前记忆保持率曲线 R(t) = e^(-t/S)</h2>
            <div className="flex items-center gap-4 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-4 bg-amber-600 inline-block" /> 当前稳定性 (S={avgStability}d)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-4 bg-emerald-600 inline-block" /> 完成复习后预期
              </span>
            </div>
          </div>

          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto forgetting-svg">
            {[0.25, 0.5, 0.72, 1].map((v) => (
              <g key={v}>
                <line
                  x1={padL}
                  y1={toY(v)}
                  x2={width - padR}
                  y2={toY(v)}
                  stroke={v === 0.72 ? '#D97706' : '#E2E8F0'}
                  strokeDasharray={v === 0.72 ? '4 3' : '2 3'}
                />
                <text
                  x={padL - 6}
                  y={toY(v) + 3.5}
                  textAnchor="end"
                  fontSize="10"
                  fill={v === 0.72 ? '#B45309' : '#64748B'}
                  className="font-mono"
                >
                  {Math.round(v * 100)}%
                </text>
              </g>
            ))}
            {[0, 3, 7, 10, 14].map((d) => (
              <text key={d} x={toX(d)} y={height - 8} textAnchor="middle" fontSize="10" fill="#64748B" className="font-mono">
                第{d}天
              </text>
            ))}
            <path d={toPath(curvePts)} fill="none" stroke="#D97706" strokeWidth="2.2" />
            <path d={toPath(reviewedCurvePts)} fill="none" stroke="#059669" strokeWidth="2.2" strokeDasharray="5 3" />
          </svg>
        </div>
      </div>

      {/* Due Reminder Control Strip */}
      <section className="rounded-xl border border-slate-200 bg-white px-5 py-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {reminderSettings.enabled ? (
              <Bell className="h-4 w-4 text-amber-700 shrink-0" />
            ) : (
              <BellOff className="h-4 w-4 text-slate-400 shrink-0" />
            )}
            <div className="text-xs text-slate-700">
              <span className="font-semibold text-slate-900">到期提醒引擎：</span>
              {dueSummary.dueTotal > 0 ? (
                <span>
                  当前有 <strong className="font-mono text-amber-800">{dueSummary.dueTotal}</strong> 张卡片到期
                  {dueSummary.dueMistakeCount > 0 && (
                    <>（含 <strong className="font-mono text-rose-700">{dueSummary.dueMistakeCount}</strong> 道错题急救）</>
                  )}
                </span>
              ) : dueSummary.nextDueAt ? (
                <span>
                  下一次到期倒计时：<strong className="font-mono text-sky-700">{formatCountdownLabel(dueSummary.nextDueAt, nowMs)}</strong>（
                  {new Date(dueSummary.nextDueAt).toLocaleString('zh-CN', {
                    month: 'numeric',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                  ）
                </span>
              ) : (
                <span>复习池为空，完成任意小节或答错题目后将自动开启遗忘临界点倒计时。</span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={reminderSettings.enabled}
                onChange={(e) =>
                  onUpdateReminderSettings({
                    ...reminderSettings,
                    enabled: e.target.checked,
                    snoozedUntil: undefined,
                  })
                }
                className="h-3.5 w-3.5 accent-sky-700 rounded"
              />
              页内到期横幅
            </label>

            <button
              type="button"
              onClick={() => void handleToggleBrowserNotification()}
              className={`rounded border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                reminderSettings.browserNotification
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-sky-400'
              }`}
            >
              {reminderSettings.browserNotification ? '桌面通知：已开启' : '开启桌面通知'}
            </button>

            <select
              aria-label="提醒巡检间隔"
              value={reminderSettings.checkIntervalMinutes}
              onChange={(e) =>
                onUpdateReminderSettings({
                  ...reminderSettings,
                  checkIntervalMinutes: Number(e.target.value),
                })
              }
              className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700 focus:border-sky-600 focus:outline-none"
            >
              <option value={5}>每 5 分钟检查</option>
              <option value={15}>每 15 分钟检查</option>
              <option value={30}>每 30 分钟检查</option>
              <option value={60}>每 60 分钟检查</option>
            </select>
          </div>
        </div>

        {notifFeedback && (
          <div className="text-[11px] text-slate-500 pl-6">{notifFeedback}</div>
        )}
      </section>

      {/* Active Recall Card Deck + Attached Interactive Exercise / Mistake */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        {activeCard ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 text-xs text-slate-500">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono font-semibold text-sky-700">
                  {chapterCodeMap.get(activeCard.chapterId) ?? 'UNIT'}
                </span>
                <span>{activeCard.kind === 'mistake' ? '错题急救卡' : '核心概念卡'}</span>
                <span className="text-slate-300">·</span>
                <span>已成功回忆 {activeCard.repetitions} 次</span>
                <span className="text-slate-300">·</span>
                <span className="font-mono tabular-nums">
                  当前估算保持率 {Math.round(estimateRetention(activeCard, nowMs) * 100)}%
                </span>
              </div>
              <button
                type="button"
                onClick={() =>
                  onJumpToChapter(
                    activeCard.chapterId,
                    activeCard.kind === 'unit' ? activeCard.targetId : undefined,
                  )
                }
                className="font-medium text-sky-700 hover:text-sky-900 cursor-pointer"
              >
                返回原章节精讲 →
              </button>
            </div>

            <h3 className="font-editorial text-xl font-bold text-slate-950">
              <MarkdownMath content={activeCard.title} inline className="text-slate-950" />
            </h3>
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                第一步 · 闭卷主动回忆（先在脑中或纸上默写公式与边界条件）
              </div>
              <MarkdownMath content={activeCard.prompt} />
            </div>

            {!revealed ? (
              <div className="pt-1 flex justify-center">
                <button
                  type="button"
                  onClick={() => setRevealed(true)}
                  className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-sky-800 transition-colors cursor-pointer"
                >
                  <Eye className="h-4 w-4" />
                  展示标准答案与核心公式
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/30 p-4">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800 mb-1.5">
                    标准要点对照
                  </div>
                  <MarkdownMath content={activeCard.answerSummary} />
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-medium text-slate-600 text-center">
                    结合下方随堂练习表现打分（SM-2 算法将自动更新下次到期提醒时间）：
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {(
                      [
                        { q: 0 as const, label: '重来（完全忘了）', style: 'border-rose-300 bg-rose-50 text-rose-900 hover:bg-rose-100' },
                        { q: 1 as const, label: '困难（卡壳很久）', style: 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100' },
                        { q: 2 as const, label: '良好（准确回忆）', style: 'border-sky-300 bg-sky-50 text-sky-900 hover:bg-sky-100' },
                        { q: 3 as const, label: '轻松（脱口而出）', style: 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100' },
                      ]
                    ).map((btn) => {
                      const preview = scheduleReview(activeCard, btn.q, nowMs);
                      return (
                        <button
                          key={btn.q}
                          type="button"
                          onClick={() => handleRate(btn.q)}
                          className={`rounded-md border px-3 py-2.5 text-center transition-colors cursor-pointer ${btn.style}`}
                        >
                          <div className="text-xs font-semibold">{btn.label}</div>
                          <div className="mt-0.5 font-mono text-[11px] opacity-80">
                            {formatIntervalLabel(preview.intervalDays)}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Carried Mini-Exercise / Mistake Drill Section */}
            {currentAttached && (
              <div className="pt-4 border-t border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <PenTool className="h-4 w-4 text-sky-700" />
                    <span className="text-xs font-semibold text-slate-900">
                      第二步 · 随堂携带{currentAttached.source === 'unit-practice' ? '闭卷小练习' : '错题重做'}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {currentAttached.source === 'exact-mistake'
                        ? '（直接联动本卡原错题，答对自动累加脱敏连胜）'
                        : currentAttached.source === 'unit-mistake'
                          ? '（优先抽取本节未脱敏错题）'
                          : '（即时做题校验是否真正掌握）'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {attachedExercises.length > 1 && (
                      <div className="flex items-center gap-1">
                        {attachedExercises.map((item, idx) => (
                          <button
                            key={item.exercise.id}
                            type="button"
                            onClick={() => {
                              setActiveAttachedIdx(idx);
                              setShowAttachedExercise(true);
                            }}
                            className={`rounded px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                              idx === activeAttachedIdx
                                ? 'bg-slate-900 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            练习 {idx + 1}
                          </button>
                        ))}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowAttachedExercise((v) => !v)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      {showAttachedExercise ? (
                        <>
                          收起练习 <ChevronUp className="h-3 w-3" />
                        </>
                      ) : (
                        <>
                          展开随堂练习 <ChevronDown className="h-3 w-3" />
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {showAttachedExercise && (
                  <ExerciseCard
                    key={currentAttached.exercise.id}
                    exercise={currentAttached.exercise}
                    chapterCode={currentAttached.chapterCode}
                    attempt={state.attempts[currentAttached.exercise.id]}
                    mistake={state.mistakes[currentAttached.exercise.id]}
                    aiConfig={aiConfig}
                    onOutcome={onExerciseOutcome}
                    onAskAI={onAskAI}
                    onOpenAIConfig={onOpenAIConfig}
                    drillMode={currentAttached.source !== 'unit-practice'}
                  />
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="py-8 text-center space-y-3">
            <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto" />
            <h3 className="text-base font-semibold text-slate-900">
              {allCards.length === 0 ? '复习队列尚未初始化' : '今日到期卡片已全部巩固完毕！'}
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
              {allCards.length === 0
                ? '在课程页点击「标记已学懂」或做错题时会自动生成卡片并开启到期提醒；你也可以一键载入前 3 章核心闭卷记忆卡（含随堂小练习）立即开始。'
                : '你可以点击下方列表中的任意卡片提前强化复习（同样携带随堂错题或闭卷小练习），或返回课程继续推进认知边界。'}
            </p>
            {allCards.length === 0 && (
              <button
                type="button"
                onClick={onSeedQuickDeck}
                className="inline-flex items-center gap-1.5 rounded-md bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer"
              >
                <Layers className="h-3.5 w-3.5" />
                一键载入核心闭卷记忆卡（4张 · 立即到期体验）
              </button>
            )}
          </div>
        )}
      </section>

      {/* Full Schedule Overview */}
      {allCards.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 bg-slate-50/70">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
              <CalendarClock className="h-4 w-4 text-sky-700" />
              全部记忆卡片排期（点击可提前带题抽查）
            </div>
            <span className="text-xs text-slate-500 font-mono tabular-nums">共 {allCards.length} 张</span>
          </div>

          <div className="divide-y divide-slate-100">
            {allCards
              .sort((a, b) => a.nextReviewAt - b.nextReviewAt)
              .map((card) => {
                const retentionPct = Math.round(estimateRetention(card, nowMs) * 100);
                const isDue = card.nextReviewAt <= nowMs;
                const linkedCount = findAttachedExercisesForReviewCard(card, chapters, state, 2).length;
                return (
                  <div
                    key={card.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50/80"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs flex-wrap">
                        <span className="font-mono font-semibold text-sky-700">
                          {chapterCodeMap.get(card.chapterId) ?? 'UNIT'}
                        </span>
                        <span className="font-semibold text-slate-900 truncate">{card.title}</span>
                        {linkedCount > 0 && (
                          <span className="font-mono text-[10px] text-slate-500">
                            · {card.kind === 'mistake' ? '含错题重做' : `附 ${linkedCount} 道小练`}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 font-mono tabular-nums">
                        保持率 {retentionPct}% · 当前间隔 {card.intervalDays} 天 · 遗忘 {card.lapses} 次
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span
                        className={`text-xs font-medium ${
                          isDue ? 'text-amber-700' : 'text-slate-500'
                        }`}
                      >
                        {isDue ? '已到期 · 立即复习' : `${formatCountdownLabel(card.nextReviewAt, nowMs)}到期`}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setPracticeEarlyCardId(card.id);
                          setRevealed(false);
                        }}
                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-sky-400 hover:text-sky-800 cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                        带题抽查
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </section>
      )}
    </div>
  );
};
