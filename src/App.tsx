import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  Bot,
  CalendarClock,
  ClipboardCheck,
  FolderPlus,
  Moon,
  Palette,
  ScrollText,
  Settings2,
  Shield,
  Sigma,
  Sun,
} from 'lucide-react';
import type {
  AIConfig,
  AIGradeResult,
  AppThemeId,
  Chapter,
  Exercise,
  KnowledgeUnit,
  LearningState,
  ReviewQuality,
  ReviewReminderSettings,
  ThinkingEffort,
} from './types/learning';
import type { TeacherQuestion } from './types/teacherBank';
import { BUILT_IN_CHAPTERS } from './data/chapters';
import { mergeCurriculum } from './utils/curriculumLoader';
import {
  buildDueReminderSummary,
  createReviewCard,
  getCognitiveBoundaryRecommendations,
  getDueReviewCards,
  scheduleReview,
} from './utils/srs';
import { recordExerciseOutcome } from './utils/mistakes';
import {
  loadAIConfig,
  loadCustomChapters,
  loadLayoutPrefs,
  loadLearningState,
  loadReminderSettings,
  loadTheme,
  saveAIConfig,
  saveCustomChapters,
  saveLayoutPrefs,
  saveLearningState,
  saveReminderSettings,
  saveTheme,
} from './utils/storage';
import {
  clampAISidebarWidth,
  computeWorkspaceLayoutMetrics,
  DEFAULT_AI_SIDEBAR_WIDTH,
  type WorkspaceLayoutPrefs,
} from './utils/workspaceLayout';
import { ChapterWorkspace } from './components/ChapterWorkspace';
import { ReviewCenter } from './components/ReviewCenter';
import { MistakeTrainer } from './components/MistakeTrainer';
import { UnitExtensionView } from './components/UnitExtensionView';
import { SemiOpenExamStudio } from './components/SemiOpenExamStudio';
import { FormulaMemoryStudio } from './components/FormulaMemoryStudio';
import { AgentTutorStudio } from './components/AgentTutorStudio';
import { AIBubbleSidebar, type ActiveAIContext } from './components/AIBubbleSidebar';
import { AIConfigModal } from './components/AIConfigModal';

type AppView = 'learn' | 'formulas' | 'agent' | 'exams' | 'review' | 'mistakes' | 'extend';

const THEME_OPTIONS: {
  id: AppThemeId;
  label: string;
  shortLabel: string;
  desc: string;
  swatch: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'academic',
    label: '学术浅白',
    shortLabel: '浅白',
    desc: '经典高对比学术纸面，清晰锐利',
    swatch: '#F8FAFC',
    icon: Sun,
  },
  {
    id: 'dark',
    label: '深邃暗色',
    shortLabel: '暗色',
    desc: '夜间护眼深蓝灰底，低眩光零霓虹',
    swatch: '#0B1120',
    icon: Moon,
  },
  {
    id: 'paper',
    label: '低调纸质',
    shortLabel: '纸质',
    desc: '暖灰牛皮纸质感，图书馆阅读不刺眼',
    swatch: '#EDE6D8',
    icon: ScrollText,
  },
  {
    id: 'stealth',
    label: '极简防窥',
    shortLabel: '防窥',
    desc: '低对比单色文档风，远看像普通技术手册',
    swatch: '#E6E8EA',
    icon: Shield,
  },
];

export default function App() {
  const [view, setView] = useState<AppView>('learn');
  const [theme, setTheme] = useState<AppThemeId>(() => loadTheme());
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [customChapters, setCustomChapters] = useState<Chapter[]>(() => loadCustomChapters());
  const [learningState, setLearningState] = useState<LearningState>(() => loadLearningState());
  const [aiConfig, setAiConfig] = useState<AIConfig>(() => loadAIConfig());
  const [reminderSettings, setReminderSettings] = useState<ReviewReminderSettings>(() =>
    loadReminderSettings(),
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const chapters = useMemo(
    () => mergeCurriculum(BUILT_IN_CHAPTERS, customChapters),
    [customChapters],
  );

  const [activeChapterId, setActiveChapterId] = useState<string>(chapters[0]?.id ?? 'ch01');
  const [activeUnitId, setActiveUnitId] = useState<string>(chapters[0]?.units[0]?.id ?? 'ch01-u1');

  const [aiSidebarOpen, setAiSidebarOpen] = useState(false);
  const [aiConfigOpen, setAiConfigOpen] = useState(false);
  const [layoutPrefs, setLayoutPrefs] = useState<WorkspaceLayoutPrefs>(() => loadLayoutPrefs());
  const [viewportWidth, setViewportWidth] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440,
  );
  const [aiResizing, setAiResizing] = useState(false);
  const [pendingAIPrompt, setPendingAIPrompt] = useState<{
    prompt: string;
    contextLabel?: string;
    nonce: number;
  } | null>(null);
  const [pendingAgentMission, setPendingAgentMission] = useState<{
    prompt: string;
    nonce: number;
  } | null>(null);
  const [activeTeacherQuestion, setActiveTeacherQuestion] = useState<{
    question: TeacherQuestion;
    draft?: string;
  } | null>(null);

  const lastNotifiedRef = useRef<number>(0);
  const themeMenuRef = useRef<HTMLDivElement | null>(null);

  // Sync theme attribute on <html> and persist
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    saveTheme(theme);
  }, [theme]);

  // Close theme menu on outside click
  useEffect(() => {
    if (!themeMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target as Node)) {
        setThemeMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [themeMenuOpen]);

  // Live clock tick every 30s so due reminders appear in real time
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    saveLearningState(learningState);
  }, [learningState]);

  useEffect(() => {
    saveAIConfig(aiConfig);
  }, [aiConfig]);

  useEffect(() => {
    saveCustomChapters(customChapters);
  }, [customChapters]);

  useEffect(() => {
    saveReminderSettings(reminderSettings);
  }, [reminderSettings]);

  useEffect(() => {
    saveLayoutPrefs(layoutPrefs);
  }, [layoutPrefs]);

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const layout = useMemo(
    () =>
      computeWorkspaceLayoutMetrics({
        viewportWidth,
        aiSidebarOpen,
        aiSidebarWidth: layoutPrefs.aiSidebarWidth,
        tocUserCollapsed: layoutPrefs.tocUserCollapsed,
      }),
    [viewportWidth, aiSidebarOpen, layoutPrefs.aiSidebarWidth, layoutPrefs.tocUserCollapsed],
  );

  const handleResizeAISidebar = (requestedWidth: number) => {
    const clamped = clampAISidebarWidth(requestedWidth, viewportWidth);
    setLayoutPrefs((prev) =>
      prev.aiSidebarWidth === clamped ? prev : { ...prev, aiSidebarWidth: clamped },
    );
  };

  const handleResetAISidebarWidth = () => {
    setLayoutPrefs((prev) => ({
      ...prev,
      aiSidebarWidth: clampAISidebarWidth(DEFAULT_AI_SIDEBAR_WIDTH, viewportWidth),
    }));
  };

  const handleToggleTocDocked = () => {
    setLayoutPrefs((prev) => ({ ...prev, tocUserCollapsed: !prev.tocUserCollapsed }));
  };

  const dueCount = useMemo(
    () => getDueReviewCards(learningState.reviewCards, nowMs).length,
    [learningState.reviewCards, nowMs],
  );

  const dueSummary = useMemo(
    () => buildDueReminderSummary(learningState.reviewCards, learningState.mistakes, nowMs),
    [learningState.reviewCards, learningState.mistakes, nowMs],
  );

  // Optional native browser Notification when cards become due
  useEffect(() => {
    if (!reminderSettings.enabled || !reminderSettings.browserNotification) return;
    if (dueSummary.dueTotal <= 0) return;
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    const cooldownMs = Math.max(5, reminderSettings.checkIntervalMinutes) * 60 * 1000;
    if (nowMs - lastNotifiedRef.current < cooldownMs) return;

    lastNotifiedRef.current = nowMs;
    try {
      new Notification('信科精要 · 遗忘曲线到期提醒', {
        body: `当前有 ${dueSummary.dueTotal} 张闭卷记忆卡到期${
          dueSummary.dueMistakeCount > 0 ? `（含 ${dueSummary.dueMistakeCount} 道错题重做）` : ''
        }，建议立即带题巩固。`,
      });
    } catch {
      // Ignore restricted notification environments
    }
  }, [dueSummary, reminderSettings, nowMs]);

  const activeMistakeCount = useMemo(
    () => Object.values(learningState.mistakes).filter((m) => m.status === 'active').length,
    [learningState.mistakes],
  );

  const recommendations = useMemo(
    () => getCognitiveBoundaryRecommendations(chapters, learningState, nowMs),
    [chapters, learningState, nowMs],
  );

  const activeContext: ActiveAIContext | null = useMemo(() => {
    if (view === 'exams' && activeTeacherQuestion) {
      const { question: q, draft } = activeTeacherQuestion;
      return {
        chapterId: `teacher-${q.chapterCode.toLowerCase()}`,
        chapterCode: q.chapterCode,
        unitId: q.id,
        unitTitle: `老师题库 Q${q.number}`,
        label: `老师题库 Q${q.number}（${q.chapterCode}）`,
        content: [
          `【老师 1044 精校题库 · Q${q.number}（${q.chapterCode}）】`,
          `【完整原题】\n${q.prompt}`,
          draft?.trim() ? `【我的作答草稿】\n${draft.trim()}` : '',
          `【精校参考解答】\n${q.answer}`,
        ]
          .filter(Boolean)
          .join('\n\n'),
      };
    }
    const ch = chapters.find((c) => c.id === activeChapterId);
    const u = ch?.units.find((unit) => unit.id === activeUnitId);
    if (!ch || !u) return null;
    return {
      chapterId: ch.id,
      chapterCode: ch.code,
      unitId: u.id,
      unitTitle: u.title,
      label: `${ch.code} · ${u.title}`,
      content: `${u.oneLiner}\n\n直觉：${u.intuition}\n\n核心内容：\n${u.formalContent}\n\n闭卷易错点：\n${u.boundaryTraps.join('\n')}`,
    };
  }, [view, activeTeacherQuestion, chapters, activeChapterId, activeUnitId]);

  const handleSelectUnit = (chapterId: string, unitId: string) => {
    setActiveChapterId(chapterId);
    setActiveUnitId(unitId);
  };

  const handleToggleUnitComplete = (chapter: Chapter, unit: KnowledgeUnit) => {
    setLearningState((prev) => {
      const exists = prev.completedUnitIds.includes(unit.id);
      const nextCompleted = exists
        ? prev.completedUnitIds.filter((id) => id !== unit.id)
        : [...prev.completedUnitIds, unit.id];

      const nextReviewCards = { ...prev.reviewCards };
      if (!exists && !nextReviewCards[unit.id]) {
        nextReviewCards[unit.id] = createReviewCard({
          id: unit.id,
          kind: 'unit',
          chapterId: chapter.id,
          targetId: unit.id,
          title: unit.title,
          prompt: unit.feynmanPrompt,
          answerSummary: `${unit.oneLiner}\n\n${unit.formalContent}`,
          now: Date.now() - 1000,
          initialIntervalDays: 0,
        });
      }

      return {
        ...prev,
        completedUnitIds: nextCompleted,
        reviewCards: nextReviewCards,
      };
    });
    setNowMs(Date.now());
  };

  const handleSaveFeynman = (unitId: string, explanation: string, aiFeedback?: AIGradeResult) => {
    setLearningState((prev) => ({
      ...prev,
      feynmanNotes: {
        ...prev.feynmanNotes,
        [unitId]: {
          unitId,
          explanation,
          score: aiFeedback?.score,
          aiFeedback,
          submittedAt: Date.now(),
        },
      },
    }));
  };

  const handleExerciseOutcome = (params: {
    exercise: Exercise;
    userAnswer: string;
    score: number;
    aiFeedback?: AIGradeResult;
  }) => {
    setLearningState((prev) =>
      recordExerciseOutcome(prev, params.exercise, {
        userAnswer: params.userAnswer,
        score: params.score,
        aiFeedback: params.aiFeedback,
      }),
    );
    setNowMs(Date.now());
  };

  const handleRateReviewCard = (cardId: string, quality: ReviewQuality) => {
    setLearningState((prev) => {
      const card = prev.reviewCards[cardId];
      if (!card) return prev;
      return {
        ...prev,
        reviewCards: {
          ...prev.reviewCards,
          [cardId]: scheduleReview(card, quality),
        },
      };
    });
    setNowMs(Date.now());
  };

  const handleSeedQuickDeck = () => {
    const seedTargets = chapters
      .slice(0, 3)
      .flatMap((ch) => ch.units.slice(0, 2).map((u) => ({ chapter: ch, unit: u })))
      .slice(0, 4);

    setLearningState((prev) => {
      const nextCards = { ...prev.reviewCards };
      const now = Date.now() - 1000;
      for (const { chapter, unit } of seedTargets) {
        if (!nextCards[unit.id]) {
          nextCards[unit.id] = createReviewCard({
            id: unit.id,
            kind: 'unit',
            chapterId: chapter.id,
            targetId: unit.id,
            title: unit.title,
            prompt: unit.feynmanPrompt,
            answerSummary: `${unit.oneLiner}\n\n**核心要点**：\n${unit.feynmanRubric
              .map((r) => `- ${r}`)
              .join('\n')}`,
            now,
            initialIntervalDays: 0,
          });
        }
      }
      return { ...prev, reviewCards: nextCards };
    });
    setNowMs(Date.now());
  };

  const handleAskAI = (prompt: string, contextLabel: string) => {
    setPendingAIPrompt({ prompt, contextLabel, nonce: Date.now() });
  };

  const handleSendToAgentTutor = (missionPrompt: string) => {
    setPendingAgentMission({ prompt: missionPrompt, nonce: Date.now() });
    setView('agent');
  };

  const handleChangeThinkingEffort = (thinkingEffort: ThinkingEffort) => {
    setAiConfig((prev) => ({ ...prev, thinkingEffort }));
  };

  const handleAddCustomChapter = (ch: Chapter) => {
    setCustomChapters((prev) => [...prev.filter((item) => item.id !== ch.id), ch]);
  };

  const handleDeleteCustomChapter = (chapterId: string) => {
    setCustomChapters((prev) => prev.filter((item) => item.id !== chapterId));
    if (activeChapterId === chapterId) {
      setActiveChapterId(BUILT_IN_CHAPTERS[0].id);
      setActiveUnitId(BUILT_IN_CHAPTERS[0].units[0].id);
    }
  };

  const showGlobalDueBanner =
    reminderSettings.enabled &&
    dueSummary.dueTotal > 0 &&
    view !== 'review' &&
    (!reminderSettings.snoozedUntil || reminderSettings.snoozedUntil <= nowMs);

  const activeThemeMeta = THEME_OPTIONS.find((t) => t.id === theme) ?? THEME_OPTIONS[0];
  const ActiveThemeIcon = activeThemeMeta.icon;

  const navItems: {
    id: AppView;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }[] = [
    { id: 'learn', label: '课程速通', icon: BookOpen },
    { id: 'formulas', label: '公式串记', icon: Sigma },
    { id: 'agent', label: 'AI 导师', icon: Bot },
    { id: 'exams', label: '刷卷与题库', icon: ClipboardCheck },
    { id: 'review', label: '遗忘曲线复习', icon: CalendarClock, count: dueCount },
    { id: 'mistakes', label: '错题特训', icon: AlertTriangle, count: activeMistakeCount },
    { id: 'extend', label: '扩展单元', icon: FolderPlus },
  ];

  return (
    <div
      style={layout.isDesktopSplit ? { paddingRight: `${layout.effectiveAiWidth}px` } : undefined}
      className={`app-shell min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A] ${
        aiResizing ? 'transition-none' : 'transition-[padding-right] duration-200 ease-out'
      }`}
    >
      {/* Top Navigation Bar — Adapts cleanly to synchronized available workspace width */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1380px] items-center justify-between gap-3 px-4 sm:px-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setView('learn')}
            className="flex items-center gap-2.5 text-left cursor-pointer shrink-0"
          >
            <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">
              <rect width="28" height="28" rx="6" fill="#0F172A" />
              <path d="M7 19C9.5 11 18.5 11 21 19" stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round" />
              <circle cx="14" cy="11" r="2.3" fill="#F8FAFC" />
            </svg>
            <div className="leading-tight">
              <div className="text-sm font-bold tracking-tight text-slate-950">信科精要</div>
              {!layout.isCompactHeader && (
                <div className="hidden sm:block text-[10px] text-slate-500">信息科学经典理论闭卷速通台</div>
              )}
            </div>
          </button>

          {/* Zone 2: Primary Navigation (Shown inline whenever remaining workspace width allows) */}
          {!layout.useCompactNavRow && (
            <nav aria-label="主导航" className="flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = view === item.id;
                const labelText = layout.isCompactHeader
                  ? item.id === 'review'
                    ? '复习'
                    : item.id === 'exams'
                      ? '题库'
                      : item.id === 'formulas'
                        ? '公式'
                        : item.id === 'agent'
                          ? '导师'
                          : item.id === 'learn'
                            ? '课程'
                            : item.id === 'mistakes'
                              ? '错题'
                              : '扩展'
                  : item.label;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setView(item.id)}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{labelText}</span>
                    {item.count !== undefined && item.count > 0 && (
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          active ? 'text-sky-300' : item.id === 'mistakes' ? 'text-rose-700' : 'text-amber-700'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          )}

          {/* Zone 3: Theme Picker + AI API Configuration */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Multi-Theme Switcher Popover */}
            <div className="relative" ref={themeMenuRef}>
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={themeMenuOpen}
                aria-label="切换阅读风格主题"
                onClick={() => setThemeMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-sky-600 hover:text-sky-800 transition-colors cursor-pointer"
              >
                <ActiveThemeIcon className="h-3.5 w-3.5 text-slate-600" />
                <span>{layout.isCompactHeader ? activeThemeMeta.shortLabel : activeThemeMeta.label}</span>
              </button>

              {themeMenuOpen && (
                <div
                  role="menu"
                  aria-label="阅读风格列表"
                  className="absolute right-0 mt-2 w-64 rounded-lg border border-slate-200 bg-white p-1.5 shadow-xl z-50 space-y-1"
                >
                  <div className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-slate-500">
                    <Palette className="h-3.5 w-3.5" />
                    阅读与防窥风格
                  </div>
                  {THEME_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = opt.id === theme;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="menuitemradio"
                        aria-checked={active}
                        onClick={() => {
                          setTheme(opt.id);
                          setThemeMenuOpen(false);
                        }}
                        className={`flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-sky-50 text-sky-950 border border-sky-200'
                            : 'text-slate-700 hover:bg-slate-50 border border-transparent'
                        }`}
                      >
                        <span
                          className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border border-slate-300"
                          style={{ backgroundColor: opt.swatch }}
                        >
                          <Icon
                            className={`h-3 w-3 ${
                              opt.id === 'dark' ? 'text-slate-200' : 'text-slate-700'
                            }`}
                          />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-xs font-semibold">{opt.label}</span>
                          <span className="block text-[11px] text-slate-500 leading-snug mt-0.5">
                            {opt.desc}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setAiConfigOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:border-sky-600 hover:text-sky-800 transition-colors cursor-pointer"
            >
              <Settings2 className="h-3.5 w-3.5 text-sky-700" />
              <span>{layout.isCompactHeader ? 'AI 接口' : 'AI 接口配置'}</span>
            </button>
          </div>
        </div>

        {/* Compact Navigation Strip — Shown whenever left workspace width is tight or on mobile */}
        {layout.useCompactNavRow && (
          <nav
            aria-label="紧凑主导航"
            className="grid grid-cols-7 border-t border-slate-100 bg-white px-1.5 py-1.5 gap-0.5"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              const shortLabel =
                item.id === 'learn'
                  ? '课程'
                  : item.id === 'formulas'
                    ? '公式'
                    : item.id === 'agent'
                      ? '导师'
                      : item.id === 'exams'
                        ? '题库'
                        : item.id === 'review'
                          ? '复习'
                          : item.id === 'mistakes'
                            ? '错题'
                            : '扩展';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  className={`flex items-center justify-center gap-0.5 rounded-md px-1 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950'
                  }`}
                >
                  <Icon className="h-3 w-3 shrink-0 hidden min-[420px]:inline" />
                  <span className="truncate">{shortLabel}</span>
                  {item.count !== undefined && item.count > 0 && (
                    <span
                      className={`font-mono text-[10px] tabular-nums ${
                        active ? 'text-sky-300' : item.id === 'mistakes' ? 'text-rose-700' : 'text-amber-700'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        )}
      </header>

      {/* Global Due Review Reminder Banner */}
      {showGlobalDueBanner && (
        <div
          role="region"
          aria-label="复习到期提醒"
          className="border-b border-amber-200 bg-amber-50/70 px-4 sm:px-6 py-2"
        >
          <div className="mx-auto max-w-[1380px] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-amber-950 min-w-0">
              <Bell className="h-3.5 w-3.5 text-amber-700 shrink-0" />
              <span className="truncate">
                <strong>遗忘曲线到期提醒：</strong>
                当前有 <span className="font-mono font-bold">{dueSummary.dueTotal}</span> 张复习卡已到期
                {dueSummary.dueMistakeCount > 0 && (
                  <>（含 <span className="font-mono font-bold">{dueSummary.dueMistakeCount}</span> 道错题回炉）</>
                )}
                {dueSummary.urgentCardTitle && <> · 优先：{dueSummary.urgentCardTitle}</>}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setView('review')}
                className="rounded bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-sky-800 cursor-pointer"
              >
                立即带题复习
              </button>
              <button
                type="button"
                onClick={() =>
                  setReminderSettings((prev) => ({
                    ...prev,
                    snoozedUntil: Date.now() + 60 * 60 * 1000,
                  }))
                }
                className="rounded border border-amber-300 bg-white px-2 py-1 text-[11px] font-medium text-amber-900 hover:bg-amber-50 cursor-pointer"
              >
                1小时后再提醒
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0">
        {view === 'learn' && (
          <ChapterWorkspace
            chapters={chapters}
            activeChapterId={activeChapterId}
            activeUnitId={activeUnitId}
            onSelectUnit={handleSelectUnit}
            state={learningState}
            recommendations={recommendations}
            aiConfig={aiConfig}
            onToggleUnitComplete={handleToggleUnitComplete}
            onSaveFeynman={handleSaveFeynman}
            onExerciseOutcome={handleExerciseOutcome}
            onAskAI={handleAskAI}
            onOpenAIConfig={() => setAiConfigOpen(true)}
            isTocDockedOpen={layout.isTocDockedOpen}
            shouldAutoCollapseToc={layout.shouldAutoCollapseToc}
            onToggleTocDocked={handleToggleTocDocked}
          />
        )}

        {view === 'formulas' && (
          <FormulaMemoryStudio
            chapters={chapters}
            onAskAI={handleAskAI}
            onJumpToUnit={(chapterId, unitId) => {
              const ch = chapters.find((c) => c.id === chapterId);
              if (ch) {
                const targetUnit = ch.units.find((u) => u.id === unitId) ?? ch.units[0];
                if (targetUnit) {
                  handleSelectUnit(ch.id, targetUnit.id);
                  setView('learn');
                }
              }
            }}
          />
        )}

        {view === 'agent' && (
          <AgentTutorStudio
            chapters={chapters}
            learningState={learningState}
            aiConfig={aiConfig}
            nowMs={nowMs}
            pendingMission={pendingAgentMission}
            onOpenAIConfig={() => setAiConfigOpen(true)}
            onJumpToUnit={(chapterId, unitId) => {
              const ch = chapters.find((c) => c.id === chapterId);
              if (ch) {
                const targetUnit = ch.units.find((u) => u.id === unitId) ?? ch.units[0];
                if (targetUnit) {
                  handleSelectUnit(ch.id, targetUnit.id);
                  setView('learn');
                }
              }
            }}
          />
        )}

        {view === 'exams' && (
          <SemiOpenExamStudio
            chapters={chapters}
            onAskAI={handleAskAI}
            onSendToAgentTutor={handleSendToAgentTutor}
            onActiveTeacherQuestionChange={setActiveTeacherQuestion}
          />
        )}

        {view === 'review' && (
          <ReviewCenter
            chapters={chapters}
            state={learningState}
            aiConfig={aiConfig}
            nowMs={nowMs}
            reminderSettings={reminderSettings}
            onUpdateReminderSettings={setReminderSettings}
            onRateCard={handleRateReviewCard}
            onExerciseOutcome={handleExerciseOutcome}
            onAskAI={handleAskAI}
            onOpenAIConfig={() => setAiConfigOpen(true)}
            onSeedQuickDeck={handleSeedQuickDeck}
            onJumpToChapter={(chId, uId) => {
              const ch = chapters.find((c) => c.id === chId) ?? chapters[0];
              handleSelectUnit(ch.id, uId ?? ch.units[0].id);
              setView('learn');
            }}
          />
        )}

        {view === 'mistakes' && (
          <MistakeTrainer
            chapters={chapters}
            state={learningState}
            aiConfig={aiConfig}
            onExerciseOutcome={handleExerciseOutcome}
            onAskAI={handleAskAI}
            onOpenAIConfig={() => setAiConfigOpen(true)}
            onJumpToPractice={() => setView('learn')}
          />
        )}

        {view === 'extend' && (
          <UnitExtensionView
            allChapters={chapters}
            customChapters={customChapters}
            learningState={learningState}
            onAddCustomChapter={handleAddCustomChapter}
            onDeleteCustomChapter={handleDeleteCustomChapter}
            onOpenChapter={(chId) => {
              const ch = chapters.find((c) => c.id === chId);
              if (ch) {
                handleSelectUnit(ch.id, ch.units[0].id);
                setView('learn');
              }
            }}
          />
        )}
      </div>

      {/* Paper-Workbench Floating AI Bubble + Collapsible & Resizable Split Sidebar */}
      {(view !== 'agent' || aiSidebarOpen) && (
        <AIBubbleSidebar
          open={aiSidebarOpen}
          onToggle={setAiSidebarOpen}
          aiConfig={aiConfig}
          onChangeThinkingEffort={handleChangeThinkingEffort}
          onOpenConfig={() => setAiConfigOpen(true)}
          activeContext={activeContext}
          chapters={chapters}
          onJumpToUnit={(chapterId, unitId) => {
            const ch = chapters.find((c) => c.id === chapterId);
            if (ch) {
              const targetUnit = ch.units.find((u) => u.id === unitId) ?? ch.units[0];
              if (targetUnit) {
                handleSelectUnit(ch.id, targetUnit.id);
                setView('learn');
              }
            }
          }}
          pendingPrompt={pendingAIPrompt}
          width={clampAISidebarWidth(layoutPrefs.aiSidebarWidth, viewportWidth)}
          viewportWidth={viewportWidth}
          isDesktopSplit={layout.isDesktopSplit}
          isResizing={aiResizing}
          onResizeWidth={handleResizeAISidebar}
          onResetWidth={handleResetAISidebarWidth}
          onResizingChange={setAiResizing}
        />
      )}

      {/* Local-First Client-Side AI API Configuration Modal */}
      <AIConfigModal
        open={aiConfigOpen}
        config={aiConfig}
        onSave={setAiConfig}
        onClose={() => setAiConfigOpen(false)}
      />
    </div>
  );
}
