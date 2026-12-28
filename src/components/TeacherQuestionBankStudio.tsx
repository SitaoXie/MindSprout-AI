import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookOpenCheck,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Filter,
  Focus,
  List,
  RotateCcw,
  Search,
  Shuffle,
  Sparkles,
  Target,
} from 'lucide-react';
import type {
  TeacherBankProgressMap,
  TeacherChapterCode,
  TeacherQuestion,
  TeacherQuestionCategory,
  TeacherQuestionStatus,
  TeacherStatusFilter,
} from '../types/teacherBank';
import {
  computeTeacherBankStats,
  filterTeacherQuestions,
  getQuestionStatus,
  loadTeacherBankProgress,
  pickTeacherQuestionCandidate,
  saveTeacherBankProgress,
  TEACHER_CATEGORY_LIST,
  TEACHER_CATEGORY_META,
  TEACHER_CHAPTER_LIST,
  TEACHER_CHAPTER_META,
  TEACHER_QUESTIONS,
  updateTeacherQuestionProgress,
} from '../utils/teacherBank';
import {
  buildTeacherQuestionAgentMission,
  buildTeacherQuestionAskAIPrompt,
} from '../utils/aiPrompts';
import { MarkdownMath } from './MarkdownMath';
import { MathInputEditor } from './MathInputEditor';

interface TeacherQuestionBankStudioProps {
  onAskAI: (prompt: string, contextLabel: string) => void;
  onSendToAgentTutor?: (missionPrompt: string) => void;
  onActiveTeacherQuestionChange?: (
    active: { question: TeacherQuestion; draft?: string } | null,
  ) => void;
}

const PAGE_SIZE = 20;

const STATUS_FILTERS: { id: TeacherStatusFilter; label: string }[] = [
  { id: 'all', label: '全部状态' },
  { id: 'unseen', label: '未练' },
  { id: 'review', label: '待巩固' },
  { id: 'mastered', label: '已掌握' },
  { id: 'bookmarked', label: '已收藏' },
  { id: 'withMath', label: '含数学公式' },
];

export const TeacherQuestionBankStudio: React.FC<TeacherQuestionBankStudioProps> = ({
  onAskAI,
  onSendToAgentTutor,
  onActiveTeacherQuestionChange,
}) => {
  const [progress, setProgress] = useState<TeacherBankProgressMap>(() => loadTeacherBankProgress());
  const [chapterFilter, setChapterFilter] = useState<TeacherChapterCode | 'ALL'>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<TeacherQuestionCategory | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<TeacherStatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [expandedAnswerIds, setExpandedAnswerIds] = useState<Record<string, boolean>>({});
  const [lastInteractedQuestionId, setLastInteractedQuestionId] = useState<string | null>(null);
  const [chaptersExpanded, setChaptersExpanded] = useState<boolean>(true);

  // Focused drill view state
  const [focusedQuestionId, setFocusedQuestionId] = useState<string | null>(null);
  const [focusedRevealAnswer, setFocusedRevealAnswer] = useState<boolean>(false);

  useEffect(() => {
    saveTeacherBankProgress(progress);
  }, [progress]);

  const stats = useMemo(() => computeTeacherBankStats(TEACHER_QUESTIONS, progress), [progress]);

  const filteredQuestions = useMemo(
    () =>
      filterTeacherQuestions(TEACHER_QUESTIONS, progress, {
        chapterCode: chapterFilter,
        category: categoryFilter,
        status: statusFilter,
        query: searchQuery,
      }),
    [progress, chapterFilter, categoryFilter, statusFilter, searchQuery],
  );

  // Reset pagination when filters change
  useEffect(() => {
    setPage(1);
  }, [chapterFilter, categoryFilter, statusFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedQuestions = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredQuestions.slice(start, start + PAGE_SIZE);
  }, [filteredQuestions, safePage]);

  const focusedQuestion: TeacherQuestion | null = useMemo(() => {
    if (!focusedQuestionId) return null;
    return (
      filteredQuestions.find((q) => q.id === focusedQuestionId) ??
      TEACHER_QUESTIONS.find((q) => q.id === focusedQuestionId) ??
      null
    );
  }, [focusedQuestionId, filteredQuestions]);

  const focusedIndexInFiltered = useMemo(() => {
    if (!focusedQuestion) return -1;
    return filteredQuestions.findIndex((q) => q.id === focusedQuestion.id);
  }, [focusedQuestion, filteredQuestions]);

  const handleSetStatus = (questionId: string, nextStatus: TeacherQuestionStatus) => {
    setProgress((prev) => {
      const current = prev[questionId]?.status ?? 'unseen';
      const resolved: TeacherQuestionStatus = current === nextStatus ? 'unseen' : nextStatus;
      return updateTeacherQuestionProgress(prev, questionId, {
        status: resolved,
        attempts: (prev[questionId]?.attempts ?? 0) + 1,
      });
    });
  };

  const handleToggleBookmark = (questionId: string) => {
    setProgress((prev) =>
      updateTeacherQuestionProgress(prev, questionId, {
        bookmarked: !(prev[questionId]?.bookmarked ?? false),
      }),
    );
  };

  const handleUpdateDraft = (questionId: string, draft: string) => {
    setProgress((prev) => updateTeacherQuestionProgress(prev, questionId, { draft }));
  };

  const activeContextQuestion = useMemo(() => {
    if (focusedQuestion) return focusedQuestion;
    if (lastInteractedQuestionId) {
      return TEACHER_QUESTIONS.find((q) => q.id === lastInteractedQuestionId) ?? null;
    }
    return null;
  }, [focusedQuestion, lastInteractedQuestionId]);

  useEffect(() => {
    if (!onActiveTeacherQuestionChange) return;
    if (!activeContextQuestion) {
      onActiveTeacherQuestionChange(null);
      return;
    }
    onActiveTeacherQuestionChange({
      question: activeContextQuestion,
      draft: progress[activeContextQuestion.id]?.draft,
    });
  }, [activeContextQuestion, progress, onActiveTeacherQuestionChange]);

  useEffect(() => {
    return () => {
      onActiveTeacherQuestionChange?.(null);
    };
  }, [onActiveTeacherQuestionChange]);

  const handleToggleAnswer = (questionId: string) => {
    setLastInteractedQuestionId(questionId);
    setExpandedAnswerIds((prev) => ({ ...prev, [questionId]: !prev[questionId] }));
  };

  const handleOpenFocus = (q: TeacherQuestion) => {
    setLastInteractedQuestionId(q.id);
    setFocusedQuestionId(q.id);
    setFocusedRevealAnswer(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePickRandomDrill = () => {
    const picked = pickTeacherQuestionCandidate(TEACHER_QUESTIONS, progress, {
      chapterCode: chapterFilter,
      category: categoryFilter,
      query: searchQuery,
      onlyUnmastered: true,
      excludeNumbers: focusedQuestion ? [focusedQuestion.number] : [],
    });
    if (picked) {
      handleOpenFocus(picked);
    }
  };

  const handleAskAIQuestion = (q: TeacherQuestion) => {
    const chMeta = TEACHER_CHAPTER_META[q.chapterCode];
    const catMeta = TEACHER_CATEGORY_META[q.category];
    const draft = progress[q.id]?.draft;
    onAskAI(
      buildTeacherQuestionAskAIPrompt({
        number: q.number,
        chapterLabel: `${q.chapterCode} ${chMeta.shortTitle}`,
        categoryLabel: catMeta.label,
        prompt: q.prompt,
        answer: q.answer,
        userDraft: draft,
      }),
      `老师题库 Q${q.number}`,
    );
  };

  const handleCoachWithAgent = (q?: TeacherQuestion) => {
    if (!onSendToAgentTutor) return;
    if (q) {
      onSendToAgentTutor(
        buildTeacherQuestionAgentMission({
          questionNumber: q.number,
          userDraft: progress[q.id]?.draft,
        }),
      );
      return;
    }
    const chMeta = chapterFilter === 'ALL' ? null : TEACHER_CHAPTER_META[chapterFilter];
    const catMeta = categoryFilter === 'ALL' ? null : TEACHER_CATEGORY_META[categoryFilter];
    onSendToAgentTutor(
      buildTeacherQuestionAgentMission({
        chapterCode: chapterFilter,
        chapterLabel: chMeta?.title,
        categoryLabel: catMeta?.label,
      }),
    );
  };

  const handleResetFilters = () => {
    setChapterFilter('ALL');
    setCategoryFilter('ALL');
    setStatusFilter('all');
    setSearchQuery('');
  };

  const hasActiveFilter =
    chapterFilter !== 'ALL' ||
    categoryFilter !== 'ALL' ||
    statusFilter !== 'all' ||
    searchQuery.trim().length > 0;

  // ==================== FOCUSED SINGLE-QUESTION DRILL MODE ====================
  if (focusedQuestion) {
    const rec = progress[focusedQuestion.id];
    const status = rec?.status ?? 'unseen';
    const isBookmarked = Boolean(rec?.bookmarked);
    const chMeta = TEACHER_CHAPTER_META[focusedQuestion.chapterCode];
    const catMeta = TEACHER_CATEGORY_META[focusedQuestion.category];
    const canPrev = focusedIndexInFiltered > 0;
    const canNext =
      focusedIndexInFiltered >= 0 && focusedIndexInFiltered < filteredQuestions.length - 1;

    return (
      <div className="space-y-5">
        {/* Top Focus Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setFocusedQuestionId(null)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-slate-900 hover:text-slate-950 transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>返回题库列表</span>
            </button>
            <div className="text-xs text-slate-500 font-mono">
              {focusedIndexInFiltered >= 0
                ? `筛选池第 ${focusedIndexInFiltered + 1} / ${filteredQuestions.length} 题`
                : `总题库 Q${focusedQuestion.number} / ${TEACHER_QUESTIONS.length}`}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!canPrev}
              onClick={() => {
                if (canPrev) handleOpenFocus(filteredQuestions[focusedIndexInFiltered - 1]);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>上一题</span>
            </button>
            <button
              type="button"
              disabled={!canNext}
              onClick={() => {
                if (canNext) handleOpenFocus(filteredQuestions[focusedIndexInFiltered + 1]);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <span>下一题</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handlePickRandomDrill}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 transition-colors cursor-pointer"
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>随机换一题</span>
            </button>
          </div>
        </div>

        {/* Main Focused Question Card */}
        <article className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-sm font-bold text-slate-950">
                Q{focusedQuestion.number}
              </span>
              <span className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                {focusedQuestion.chapterCode} · {chMeta.shortTitle}
              </span>
              <span
                className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${catMeta.badgeClass}`}
              >
                {catMeta.label}
              </span>
              {focusedQuestion.tags.map((tag) => (
                <span
                  key={tag}
                  className="text-[11px] text-slate-500 bg-slate-100 rounded px-1.5 py-0.5"
                >
                  {tag}
                </span>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-pressed={isBookmarked}
                onClick={() => handleToggleBookmark(focusedQuestion.id)}
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  isBookmarked
                    ? 'border-amber-300 bg-amber-50 text-amber-800'
                    : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
                }`}
              >
                {isBookmarked ? (
                  <BookmarkCheck className="h-3.5 w-3.5" />
                ) : (
                  <Bookmark className="h-3.5 w-3.5" />
                )}
                <span>{isBookmarked ? '已收藏' : '收藏'}</span>
              </button>
              <button
                type="button"
                aria-pressed={status === 'review'}
                onClick={() => handleSetStatus(focusedQuestion.id, 'review')}
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  status === 'review'
                    ? 'border-amber-400 bg-amber-100 text-amber-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-amber-300 hover:text-amber-800'
                }`}
              >
                <Target className="h-3.5 w-3.5" />
                <span>待巩固</span>
              </button>
              <button
                type="button"
                aria-pressed={status === 'mastered'}
                onClick={() => handleSetStatus(focusedQuestion.id, 'mastered')}
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  status === 'mastered'
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-400 hover:text-emerald-700'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{status === 'mastered' ? '已掌握' : '标记掌握'}</span>
              </button>
            </div>
          </div>

          {/* Proofread Question Stem */}
          <div className="px-5 sm:px-7 py-6 space-y-6">
            <div className="text-[15px] leading-relaxed text-slate-900">
              <MarkdownMath content={focusedQuestion.prompt} />
            </div>

            {/* Scratchpad Editor */}
            <div className="border-t border-slate-100 pt-5">
              <MathInputEditor
                id={`teacher-draft-${focusedQuestion.id}`}
                label="我的作答草稿 / 推导提纲（自动保存，支持 LaTeX 公式）"
                value={rec?.draft ?? ''}
                onChange={(val) => handleUpdateDraft(focusedQuestion.id, val)}
                rows={4}
                defaultPreview={false}
                placeholder="在这里写下你的核心思路、关键公式或数值计算过程，再对照下方精校参考答案自检..."
              />
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => setFocusedRevealAnswer((v) => !v)}
                className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  focusedRevealAnswer
                    ? 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                    : 'bg-sky-700 text-white hover:bg-sky-800'
                }`}
              >
                {focusedRevealAnswer ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" />
                    <span>隐藏精校参考答案</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" />
                    <span>展开精校参考答案</span>
                  </>
                )}
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleAskAIQuestion(focusedQuestion)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-800 hover:bg-sky-100 transition-colors cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>问 AI 侧栏讲透</span>
                </button>
                {onSendToAgentTutor && (
                  <button
                    type="button"
                    onClick={() => handleCoachWithAgent(focusedQuestion)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-800 transition-colors cursor-pointer"
                  >
                    <Bot className="h-3.5 w-3.5" />
                    <span>交给 AI 导师批改追问</span>
                  </button>
                )}
              </div>
            </div>

            {/* Proofread Standard Answer */}
            {focusedRevealAnswer && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 px-5 py-4 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-emerald-900">
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpenCheck className="h-4 w-4 text-emerald-700" />
                    <span>精校参考答案（公式已校验）</span>
                  </span>
                  <span className="font-mono text-[11px] text-emerald-700">
                    Q{focusedQuestion.number}
                  </span>
                </div>
                <div className="text-sm leading-relaxed text-slate-800">
                  <MarkdownMath content={focusedQuestion.answer} />
                </div>
              </div>
            )}
          </div>
        </article>
      </div>
    );
  }

  // ==================== BROWSE & PRE-ARRANGED DECK HUB ====================
  return (
    <div className="space-y-6">
      {/* Compact Header + Global Stats + Primary CTAs */}
      <section className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-sky-800">
            <BookOpenCheck className="h-4 w-4" />
            <span>
              老师全课程精校练习题库 · {stats.total} 题完整录入 · {stats.withMath} 题含 KaTeX 精校公式
            </span>
          </div>
          <h1 className="font-editorial text-2xl sm:text-[26px] font-bold tracking-tight text-slate-950">
            按章节与题型预编排，边刷原题边让 AI 导师抽考
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            已将飞书原题库全部 1,044 道题的断行、矩阵、求和/积分、上下标与引号排版逐项精校，并按 <strong>U01–U10 课程章节 + 生信搜索 + 跨章综合</strong> 与 7 大题型编排。所有题目已接入 <strong>AI 导师</strong> 工具池，可直接抽题追问。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-5 text-right">
            <div>
              <div className="text-[11px] font-medium text-slate-500">已掌握</div>
              <div className="font-mono text-lg font-bold text-emerald-700 tabular-nums">
                {stats.mastered}
                <span className="text-xs font-normal text-slate-400"> / {stats.total}</span>
              </div>
            </div>
            <div className="h-7 w-px bg-slate-200" />
            <div>
              <div className="text-[11px] font-medium text-slate-500">待巩固</div>
              <div className="font-mono text-lg font-bold text-amber-700 tabular-nums">
                {stats.review}
              </div>
            </div>
            <div className="h-7 w-px bg-slate-200" />
            <div>
              <div className="text-[11px] font-medium text-slate-500">已收藏</div>
              <div className="font-mono text-lg font-bold text-sky-800 tabular-nums">
                {stats.bookmarked}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePickRandomDrill}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:border-slate-900 transition-colors cursor-pointer"
            >
              <Shuffle className="h-3.5 w-3.5 text-sky-700" />
              <span>随机抽 1 题实战</span>
            </button>
            {onSendToAgentTutor && (
              <button
                type="button"
                onClick={() => handleCoachWithAgent()}
                className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-800 transition-colors cursor-pointer"
              >
                <Bot className="h-3.5 w-3.5" />
                <span>让 AI 导师考我当前专题</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Pre-Arranged 12-Chapter Deck Navigator */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              章节预编排题包（12 个专题）
            </h2>
            {chapterFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setChapterFilter('ALL')}
                className="text-xs font-semibold text-sky-700 hover:text-sky-900 cursor-pointer"
              >
                查看全部 {stats.total} 题
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setChaptersExpanded((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <span>{chaptersExpanded ? '收起章节网格' : '展开章节网格'}</span>
            {chaptersExpanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {chaptersExpanded && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-2.5">
            {TEACHER_CHAPTER_LIST.map((ch) => {
              const bucket = stats.byChapter[ch.code];
              const active = chapterFilter === ch.code;
              const pct = bucket.total > 0 ? Math.round((bucket.mastered / bucket.total) * 100) : 0;

              return (
                <button
                  key={ch.code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setChapterFilter(active ? 'ALL' : ch.code)}
                  className={`text-left rounded-lg border px-3 py-2.5 transition-all cursor-pointer ${
                    active
                      ? 'border-sky-600 bg-sky-50/70 ring-1 ring-sky-600/30'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`font-mono text-xs font-bold ${
                        active ? 'text-sky-800' : 'text-slate-900'
                      }`}
                    >
                      {ch.code}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                      {bucket.total} 题
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs font-medium text-slate-700 truncate">
                    {ch.shortTitle}
                  </div>
                  <div className="mt-2 h-1 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Filter & Search Toolbar */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-3.5">
        <div className="flex flex-wrap items-center gap-3">
          {/* Instant Search Input */}
          <div className="relative flex-1 min-w-[240px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="搜索老师题库题目、题号或公式关键词"
              placeholder="搜题号（如 Q534、Q547）或关键词（如 Kalman、DFT、Huffman、MDL、DPO）..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50/60 pl-9 pr-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:bg-white focus:outline-none"
            />
          </div>

          {/* Status Selector */}
          <div className="flex items-center gap-1.5">
            <Filter className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <select
              aria-label="按练习状态筛选"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as TeacherStatusFilter)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 focus:border-sky-600 focus:outline-none cursor-pointer"
            >
              {STATUS_FILTERS.map((sf) => (
                <option key={sf.id} value={sf.id}>
                  {sf.label}
                </option>
              ))}
            </select>
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-950 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>重置筛选</span>
            </button>
          )}
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
          <button
            type="button"
            aria-pressed={categoryFilter === 'ALL'}
            onClick={() => setCategoryFilter('ALL')}
            className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
              categoryFilter === 'ALL'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            全部题型 ({stats.total})
          </button>
          {TEACHER_CATEGORY_LIST.map((cat) => {
            const active = categoryFilter === cat.id;
            const count = stats.byCategory[cat.id].total;
            return (
              <button
                key={cat.id}
                type="button"
                aria-pressed={active}
                title={cat.description}
                onClick={() => setCategoryFilter(active ? 'ALL' : cat.id)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-sky-700 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat.label} ({count})
              </button>
            );
          })}
        </div>
      </section>

      {/* Result Count + Pagination Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <List className="h-3.5 w-3.5 text-slate-400" />
          <span>
            当前匹配 <strong className="font-mono text-slate-950">{filteredQuestions.length}</strong>{' '}
            题
            {filteredQuestions.length > 0 && (
              <>
                {' '}
                · 第 <strong className="font-mono">{safePage}</strong> / {totalPages} 页
              </>
            )}
          </span>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              上一页
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              下一页
            </button>
          </div>
        )}
      </div>

      {/* Question Cards List */}
      {pagedQuestions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center space-y-3">
          <p className="text-sm font-medium text-slate-700">当前筛选条件下没有匹配的题目</p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>清空筛选条件</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {pagedQuestions.map((q) => {
            const status = getQuestionStatus(progress, q.id);
            const isBookmarked = Boolean(progress[q.id]?.bookmarked);
            const isExpanded = Boolean(expandedAnswerIds[q.id]);
            const chMeta = TEACHER_CHAPTER_META[q.chapterCode];
            const catMeta = TEACHER_CATEGORY_META[q.category];

            return (
              <article
                key={q.id}
                className={`rounded-xl border bg-white transition-colors ${
                  status === 'mastered'
                    ? 'border-emerald-200/90'
                    : status === 'review'
                      ? 'border-amber-200'
                      : 'border-slate-200'
                }`}
              >
                {/* Card Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 sm:px-5 py-2.5 bg-slate-50/50">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-950">Q{q.number}</span>
                    <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                      {q.chapterCode} · {chMeta.shortTitle}
                    </span>
                    <span
                      className={`rounded border px-1.5 py-0.5 text-[11px] font-semibold ${catMeta.badgeClass}`}
                    >
                      {catMeta.label}
                    </span>
                    {q.tags.slice(0, 2).map((tag) => (
                      <span
                        key={tag}
                        className="hidden sm:inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-500"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`收藏 Q${q.number}`}
                      aria-pressed={isBookmarked}
                      onClick={() => handleToggleBookmark(q.id)}
                      className={`rounded p-1.5 transition-colors cursor-pointer ${
                        isBookmarked
                          ? 'text-amber-600 bg-amber-50'
                          : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {isBookmarked ? (
                        <BookmarkCheck className="h-3.5 w-3.5" />
                      ) : (
                        <Bookmark className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      aria-pressed={status === 'review'}
                      onClick={() => handleSetStatus(q.id, 'review')}
                      className={`rounded px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        status === 'review'
                          ? 'bg-amber-100 text-amber-900'
                          : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
                      }`}
                    >
                      待巩固
                    </button>
                    <button
                      type="button"
                      aria-pressed={status === 'mastered'}
                      onClick={() => handleSetStatus(q.id, 'mastered')}
                      className={`rounded px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        status === 'mastered'
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
                      }`}
                    >
                      {status === 'mastered' ? '已掌握' : '掌握'}
                    </button>
                  </div>
                </div>

                {/* Question Body */}
                <div className="px-4 sm:px-5 py-4 space-y-3.5">
                  <div className="text-sm leading-relaxed text-slate-900">
                    <MarkdownMath content={q.prompt} />
                  </div>

                  {/* Card Footer Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => handleToggleAnswer(q.id)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-sky-600 hover:text-sky-800 transition-colors cursor-pointer"
                      >
                        {isExpanded ? (
                          <>
                            <EyeOff className="h-3.5 w-3.5" />
                            <span>收起精校答案</span>
                          </>
                        ) : (
                          <>
                            <Eye className="h-3.5 w-3.5" />
                            <span>展开精校答案</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleOpenFocus(q)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                      >
                        <Focus className="h-3.5 w-3.5 text-sky-700" />
                        <span>专注刷题</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleAskAIQuestion(q)}
                        className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50/70 px-2.5 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 transition-colors cursor-pointer"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>问 AI 讲透</span>
                      </button>
                      {onSendToAgentTutor && (
                        <button
                          type="button"
                          onClick={() => handleCoachWithAgent(q)}
                          className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 transition-colors cursor-pointer"
                        >
                          <Bot className="h-3.5 w-3.5" />
                          <span>交给 AI 导师出题</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Collapsible Proofread Answer */}
                  {isExpanded && (
                    <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/35 px-4 py-3.5 space-y-1.5">
                      <div className="text-[11px] font-bold text-emerald-800">
                        精校参考答案（Q{q.number}）
                      </div>
                      <div className="text-sm leading-relaxed text-slate-800">
                        <MarkdownMath content={q.answer} />
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Bottom Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-600">
          <span>
            显示第 {(safePage - 1) * PAGE_SIZE + 1}–
            {Math.min(safePage * PAGE_SIZE, filteredQuestions.length)} 题，共{' '}
            {filteredQuestions.length} 题
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => {
                setPage((p) => Math.max(1, p - 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="rounded border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              上一页
            </button>
            <span className="font-mono px-2">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => {
                setPage((p) => Math.min(totalPages, p + 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="rounded border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              下一页
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
