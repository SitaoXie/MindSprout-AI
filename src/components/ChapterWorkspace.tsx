import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Compass,
  GraduationCap,
  Loader2,
  PanelLeftClose,
  PanelLeftOpen,
  PenLine,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AIConfig,
  AIGradeResult,
  BoundaryRecommendation,
  Chapter,
  Exercise,
  ImageAttachment,
  KnowledgeUnit,
  LearningState,
} from '../types/learning';
import { computeChapterMastery } from '../utils/srs';
import { gradeAnswerWithAI, isAIConfigReady } from '../utils/aiClient';
import {
  cleanAcademicJargon,
  loadStudyFlowMode,
  orderUnitInlineExercises,
  saveStudyFlowMode,
  type StudyFlowMode,
} from '../utils/studyFlow';
import { CHAPTER_GUIDES } from '../data/chapterGuides';
import { getUnitGuide } from '../data/unitGuides';
import { MarkdownMath } from './MarkdownMath';
import { MathInputEditor } from './MathInputEditor';
import { InteractiveWidgetHost } from './InteractiveWidgets';
import { ExerciseCard } from './ExerciseCard';
import { WorkedExampleBox } from './WorkedExampleBox';
import { FormulaClozeDeck } from './FormulaClozeDeck';
import { ChapterGuideBanner } from './ChapterGuideBanner';
import { GuidedLessonFlow } from './GuidedLessonFlow';

type WorkspaceTab = 'learn' | 'feynman' | 'practice';

interface ChapterWorkspaceProps {
  chapters: Chapter[];
  activeChapterId: string;
  activeUnitId: string;
  onSelectUnit: (chapterId: string, unitId: string) => void;
  state: LearningState;
  recommendations: BoundaryRecommendation[];
  aiConfig: AIConfig;
  onToggleUnitComplete: (chapter: Chapter, unit: KnowledgeUnit) => void;
  onSaveFeynman: (unitId: string, explanation: string, aiFeedback?: AIGradeResult) => void;
  onExerciseOutcome: (params: {
    exercise: Exercise;
    userAnswer: string;
    score: number;
    aiFeedback?: AIGradeResult;
  }) => void;
  onAskAI: (prompt: string, contextLabel: string) => void;
  onOpenAIConfig: () => void;
  isTocDockedOpen: boolean;
  shouldAutoCollapseToc: boolean;
  onToggleTocDocked: () => void;
}

export const ChapterWorkspace: React.FC<ChapterWorkspaceProps> = ({
  chapters,
  activeChapterId,
  activeUnitId,
  onSelectUnit,
  state,
  recommendations,
  aiConfig,
  onToggleUnitComplete,
  onSaveFeynman,
  onExerciseOutcome,
  onAskAI,
  onOpenAIConfig,
  isTocDockedOpen,
  shouldAutoCollapseToc,
  onToggleTocDocked,
}) => {
  const [tab, setTab] = useState<WorkspaceTab>('learn');
  const [studyFlowMode, setStudyFlowMode] = useState<StudyFlowMode>(() => loadStudyFlowMode());
  const [tocDrawerOpen, setTocDrawerOpen] = useState(false);
  const [showAllChapterExercises, setShowAllChapterExercises] = useState(true);
  const [feynmanDrafts, setFeynmanDrafts] = useState<Record<string, string>>({});
  const [feynmanImages, setFeynmanImages] = useState<Record<string, ImageAttachment[]>>({});
  const [feynmanGrading, setFeynmanGrading] = useState(false);
  const [feynmanThinking, setFeynmanThinking] = useState('');
  const [feynmanThinkOpen, setFeynmanThinkOpen] = useState(false);
  const [feynmanError, setFeynmanError] = useState<string | null>(null);
  const [showRubric, setShowRubric] = useState(false);

  const activeChapter = useMemo(
    () => chapters.find((c) => c.id === activeChapterId) ?? chapters[0],
    [chapters, activeChapterId],
  );

  const activeUnit = useMemo(
    () => activeChapter?.units.find((u) => u.id === activeUnitId) ?? activeChapter?.units[0],
    [activeChapter, activeUnitId],
  );

  // Group chapters by pedagogical stage
  const groupedModules = useMemo(() => {
    const groups: { title: string; items: Chapter[] }[] = [];
    for (const ch of chapters) {
      const existing = groups.find((g) => g.title === ch.moduleTitle);
      if (existing) existing.items.push(ch);
      else groups.push({ title: ch.moduleTitle, items: [ch] });
    }
    return groups;
  }, [chapters]);

  const unitInlineExercises = useMemo(
    () => (activeChapter && activeUnit ? orderUnitInlineExercises(activeChapter.exercises, activeUnit.id) : []),
    [activeChapter, activeUnit],
  );

  // Compute next micro-unit across ordered chapters for frictionless forward study
  const nextUnitTarget = useMemo(() => {
    if (!activeChapter || !activeUnit) return null;
    const flat: { chapterId: string; chapterCode: string; unitId: string; unitTitle: string }[] = [];
    for (const ch of chapters) {
      for (const u of ch.units) {
        flat.push({ chapterId: ch.id, chapterCode: ch.code, unitId: u.id, unitTitle: u.title });
      }
    }
    const idx = flat.findIndex((item) => item.chapterId === activeChapter.id && item.unitId === activeUnit.id);
    if (idx < 0 || idx >= flat.length - 1) return null;
    return flat[idx + 1];
  }, [chapters, activeChapter, activeUnit]);

  if (!activeChapter || !activeUnit) return null;

  const activeChapterGuide = CHAPTER_GUIDES[activeChapter.id];
  const activeUnitGuide = getUnitGuide(activeUnit.id);
  const isUnitCompleted = state.completedUnitIds.includes(activeUnit.id);
  const savedFeynman = state.feynmanNotes[activeUnit.id];
  const feynmanText = feynmanDrafts[activeUnit.id] ?? savedFeynman?.explanation ?? '';
  const unitFeynmanImages = feynmanImages[activeUnit.id] ?? [];

  const visibleExercises = showAllChapterExercises
    ? activeChapter.exercises
    : activeChapter.exercises.filter((ex) => ex.unitId === activeUnit.id);

  const handleChangeStudyFlowMode = (next: StudyFlowMode) => {
    setStudyFlowMode(next);
    saveStudyFlowMode(next);
  };

  const handleFeynmanAIGrade = async () => {
    if (!feynmanText.trim() && unitFeynmanImages.length === 0) return;
    if (!isAIConfigReady(aiConfig)) {
      onOpenAIConfig();
      return;
    }
    setFeynmanGrading(true);
    setFeynmanError(null);
    setFeynmanThinking('');
    try {
      const res = await gradeAnswerWithAI(
        aiConfig,
        {
          mode: 'feynman',
          title: `费曼复述 · ${activeUnit.title}`,
          prompt: activeUnit.feynmanPrompt,
          referenceAnswer: `${activeUnit.oneLiner}\n\n${activeUnit.intuition}\n\n${activeUnit.formalContent}`,
          rubricPoints: activeUnit.feynmanRubric,
          userAnswer: feynmanText,
          userImages: unitFeynmanImages.length > 0 ? unitFeynmanImages : undefined,
        },
        (t) => setFeynmanThinking(t),
      );
      onSaveFeynman(
        activeUnit.id,
        feynmanText.trim() || `[附带 ${unitFeynmanImages.length} 张手写推导图]`,
        res,
      );
    } catch (err) {
      setFeynmanError(err instanceof Error ? err.message : 'AI 费曼评估失败，请检查接口配置。');
    } finally {
      setFeynmanGrading(false);
    }
  };

  // Close slide-over TOC drawer if workspace expands back into docked mode
  useEffect(() => {
    if (isTocDockedOpen && tocDrawerOpen) {
      setTocDrawerOpen(false);
    }
  }, [isTocDockedOpen, tocDrawerOpen]);

  // Keyboard shortcuts: Escape closes drawer; Cmd/Ctrl + B toggles directory
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && tocDrawerOpen) {
        setTocDrawerOpen(false);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        if (shouldAutoCollapseToc) {
          setTocDrawerOpen((v) => !v);
        } else {
          onToggleTocDocked();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tocDrawerOpen, shouldAutoCollapseToc, onToggleTocDocked]);

  const handleSelectUnitSafe = (chId: string, uId: string, preserveTab = false) => {
    if (!preserveTab && chId !== activeChapter.id) {
      setTab('learn');
    }
    onSelectUnit(chId, uId);
    setFeynmanError(null);
    setFeynmanThinking('');
    if (tocDrawerOpen) {
      setTocDrawerOpen(false);
    }
  };

  const handleTocExpandAction = () => {
    if (shouldAutoCollapseToc) {
      setTocDrawerOpen(true);
    } else {
      onToggleTocDocked();
    }
  };

  const topRecommendation = recommendations[0];

  const renderTocBody = (inDrawer: boolean) => (
    <div className="space-y-4">
      {/* Cognitive Boundary Priority Banner */}
      {topRecommendation && (
        <div className="rounded-lg border border-sky-200 bg-sky-50/60 p-3.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-800">
            <Compass className="h-3.5 w-3.5" />
            当前认知边界推荐
          </div>
          <button
            type="button"
            onClick={() => {
              handleSelectUnitSafe(topRecommendation.chapterId, topRecommendation.unitId, true);
              setTab(topRecommendation.category === 'mistake-urgent' ? 'practice' : 'learn');
            }}
            className="mt-1.5 block w-full text-left group cursor-pointer"
          >
            <div className="text-xs font-semibold text-slate-900 group-hover:text-sky-800">
              <span className="font-mono text-sky-700 mr-1.5">{topRecommendation.chapterCode}</span>
              {topRecommendation.title}
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-600">
              {topRecommendation.reason}
            </p>
          </button>
        </div>
      )}

      {/* Ordered Learning Stages */}
      <nav aria-label="课程章节导航" className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-start justify-between gap-2 border-b border-slate-200 px-3.5 py-2.5 bg-slate-50/70">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900">优化学习路线（非原课件序）</div>
            <div className="text-[11px] text-slate-500 mt-0.5">先压后传、先 Fisher 后 MDL，消除前置断层</div>
          </div>
          {!inDrawer && (
            <button
              type="button"
              onClick={onToggleTocDocked}
              aria-label="收起左侧目录"
              title="收起目录 (⌘B / Ctrl+B)"
              className="mt-0.5 shrink-0 rounded p-1 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 cursor-pointer"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        <div
          className={`divide-y divide-slate-100 overflow-y-auto ${
            inDrawer ? 'max-h-[calc(100vh-230px)]' : 'max-h-[calc(100vh-260px)]'
          }`}
        >
          {groupedModules.map((group) => (
            <div key={group.title} className="p-2.5">
              <div className="px-2 py-1 text-[11px] font-semibold text-slate-400 tracking-wide">
                {group.title}
              </div>
              <div className="mt-1 space-y-1">
                {group.items.map((ch) => {
                  const masteryPct = Math.round(computeChapterMastery(ch, state) * 100);
                  const isActiveCh = ch.id === activeChapter.id;

                  return (
                    <div key={ch.id} className="rounded-md overflow-hidden">
                      <button
                        type="button"
                        onClick={() => handleSelectUnitSafe(ch.id, ch.units[0].id)}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 text-left transition-colors cursor-pointer rounded-md ${
                          isActiveCh
                            ? 'bg-slate-900 text-white'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`font-mono text-[11px] font-semibold ${
                                isActiveCh ? 'text-sky-300' : 'text-sky-700'
                              }`}
                            >
                              {ch.code}
                            </span>
                            <span className="text-xs font-medium truncate">{ch.title}</span>
                          </div>
                        </div>
                        <span
                          className={`font-mono text-[11px] tabular-nums shrink-0 ${
                            isActiveCh
                              ? 'text-slate-300'
                              : masteryPct >= 80
                                ? 'text-emerald-700 font-semibold'
                                : 'text-slate-400'
                          }`}
                        >
                          {masteryPct}%
                        </span>
                      </button>

                      {isActiveCh && (
                        <div className="mt-1 ml-2 pl-2.5 border-l border-slate-200 space-y-0.5 py-0.5">
                          {ch.units.map((u) => {
                            const activeU = u.id === activeUnit.id;
                            const doneU = state.completedUnitIds.includes(u.id);
                            return (
                              <button
                                key={u.id}
                                type="button"
                                onClick={() => handleSelectUnitSafe(ch.id, u.id)}
                                className={`w-full flex items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                                  activeU
                                    ? 'bg-sky-50 text-sky-900 font-semibold'
                                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                                }`}
                              >
                                <span className="truncate">
                                  <MarkdownMath content={cleanAcademicJargon(u.title)} inline />
                                </span>
                                {doneU && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </nav>
    </div>
  );

  return (
    <>
      {/* Slide-Over Curriculum Directory Drawer when collapsed on compact space */}
      {!isTocDockedOpen && tocDrawerOpen && (
        <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="课程目录抽屉">
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-[1px]"
            onClick={() => setTocDrawerOpen(false)}
          />
          <div className="relative z-10 flex h-full w-[308px] max-w-[86vw] flex-col border-r border-slate-200 bg-[#F8FAFC] shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
              <div>
                <div className="text-sm font-semibold text-slate-900">课程单元目录</div>
                <div className="text-[11px] text-slate-500">
                  {shouldAutoCollapseToc ? '当前空间紧凑，已自动折叠为抽屉' : '点击单元即可切换学习'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTocDrawerOpen(false)}
                aria-label="关闭课程目录抽屉"
                className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3.5">{renderTocBody(true)}</div>
          </div>
        </div>
      )}

      <div
        className={`mx-auto px-4 sm:px-6 py-6 ${
          isTocDockedOpen ? 'max-w-[1380px] flex items-start gap-6' : 'max-w-[1040px]'
        }`}
      >
        {/* Docked Left Navigation Sidebar (Collapsible manually or automatically when space is tight) */}
        {isTocDockedOpen && (
          <aside
            aria-label="左侧课程目录"
            className="w-[268px] shrink-0 sticky top-20"
          >
            {renderTocBody(false)}
          </aside>
        )}

        {/* Main Learning Stage */}
        <main className="flex-1 space-y-5 min-w-0">
          {/* Chapter Bridge & 10-Minute Video Recommendations */}
          {activeChapterGuide && (
            <ChapterGuideBanner
              key={activeChapter.id}
              chapterCode={activeChapter.code}
              chapterTitle={activeChapter.title}
              guide={activeChapterGuide}
            />
          )}

          {/* Chapter & Unit Header Card */}
          <header className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                {!isTocDockedOpen && (
                  <button
                    type="button"
                    onClick={handleTocExpandAction}
                    aria-label="展开课程目录"
                    title={
                      shouldAutoCollapseToc
                        ? '空间紧凑已自动收起，点击以抽屉展开目录 (⌘B / Ctrl+B)'
                        : '展开左侧目录 (⌘B / Ctrl+B)'
                    }
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-800 hover:border-sky-500 hover:text-sky-800 transition-colors cursor-pointer"
                  >
                    <PanelLeftOpen className="h-3.5 w-3.5 text-sky-700" />
                    <span>目录</span>
                  </button>
                )}
                <span className="font-mono font-semibold text-sky-700">{activeChapter.code}</span>
                <span className="truncate">{activeChapter.title}</span>
                <span className="text-slate-300">·</span>
                <span className="inline-flex items-center gap-1 shrink-0">
                  <Clock className="h-3.5 w-3.5" />约 {activeUnit.estimatedMinutes} 分钟
                </span>
                <span className="text-slate-300">·</span>
                <span className="shrink-0">难度 L{activeUnit.difficulty}</span>
              </div>

              <button
                type="button"
                onClick={() =>
                  onAskAI(
                    `请用零基础大白话帮我把【${activeUnit.title}】最核心的 1-2 个公式、每个符号的意思和一个最简单的数字例子讲清楚。`,
                    `${activeChapter.code} · ${activeUnit.title}`,
                  )
                }
                className="inline-flex items-center gap-1.5 font-medium text-sky-700 hover:text-sky-900 cursor-pointer"
              >
                <Bot className="h-3.5 w-3.5" />
                让 AI 用大白话讲透本节
              </button>
            </div>

            <h1 className="mt-2 font-editorial text-2xl font-bold text-slate-950 tracking-tight">
              <MarkdownMath content={cleanAcademicJargon(activeUnit.title)} inline className="text-slate-950" />
            </h1>
            <div className="mt-1 text-sm text-slate-600">
              <MarkdownMath content={cleanAcademicJargon(activeUnit.subtitle)} inline className="text-slate-600" />
            </div>

            {/* 3-Mode Study Tabs + Learning Flow Switcher */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-200 pt-4">
              <div className="flex flex-wrap items-center gap-2">
                {[
                  {
                    id: 'learn' as const,
                    label: studyFlowMode === 'guided' ? '1. 四步闯关学懂' : '1. 完整单页总览',
                    icon: BookOpen,
                  },
                  { id: 'feynman' as const, label: '2. 费曼输出防伪懂', icon: PenLine },
                  {
                    id: 'practice' as const,
                    label: `3. 本章题库 (${activeChapter.exercises.length})`,
                    icon: GraduationCap,
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTab(item.id)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80 hover:text-slate-950'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {tab === 'learn' && (
                <div
                  role="group"
                  aria-label="学习视图切换"
                  className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 p-0.5 text-[11px]"
                >
                  <button
                    type="button"
                    aria-pressed={studyFlowMode === 'guided'}
                    onClick={() => handleChangeStudyFlowMode('guided')}
                    className={`rounded px-2.5 py-1 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      studyFlowMode === 'guided'
                        ? 'bg-white text-sky-800 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    四步闯关（推荐）
                  </button>
                  <button
                    type="button"
                    aria-pressed={studyFlowMode === 'overview'}
                    onClick={() => handleChangeStudyFlowMode('overview')}
                    className={`rounded px-2.5 py-1 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      studyFlowMode === 'overview'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    完整单页总览
                  </button>
                </div>
              )}
            </div>
          </header>

          {/* TAB 1: Guided 4-Step Micro-Lesson OR Full Single-Page Overview */}
          {tab === 'learn' &&
            (studyFlowMode === 'guided' ? (
              <GuidedLessonFlow
                chapter={activeChapter}
                unit={activeUnit}
                guide={activeUnitGuide}
                unitInlineExercises={unitInlineExercises}
                state={state}
                aiConfig={aiConfig}
                isUnitCompleted={isUnitCompleted}
                nextUnitTarget={nextUnitTarget}
                onSelectUnit={(chId, uId) => handleSelectUnitSafe(chId, uId)}
                onToggleUnitComplete={onToggleUnitComplete}
                onExerciseOutcome={onExerciseOutcome}
                onAskAI={onAskAI}
                onOpenAIConfig={onOpenAIConfig}
                onGoFeynman={() => setTab('feynman')}
                onGoAllPractice={() => {
                  setShowAllChapterExercises(true);
                  setTab('practice');
                }}
              />
            ) : (
              /* Full Single-Page Overview (Never hides definitions; includes symbol glossary + 30s warmup) */
              <div className="space-y-5">
                <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-lg border border-sky-200 bg-sky-50/40 p-4">
                    <div className="text-xs font-semibold text-sky-900 mb-1.5">一句话抓核心</div>
                    <MarkdownMath content={cleanAcademicJargon(activeUnit.oneLiner)} compact />
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-white p-4">
                    <div className="text-xs font-semibold text-slate-700 mb-1.5">生活类比与物理画面</div>
                    <MarkdownMath content={cleanAcademicJargon(activeUnit.intuition)} compact />
                  </div>
                </section>

                {activeUnitGuide && (
                  <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
                    <div className="text-sm font-semibold text-slate-950">本节核心公式与逐符号白话翻译</div>
                    <div className="space-y-2.5">
                      {activeUnitGuide.coreFormulas.map((cf, idx) => (
                        <div key={idx} className="rounded-lg border border-sky-200/80 bg-sky-50/30 p-3.5 space-y-1.5">
                          <div className="text-xs font-semibold text-slate-900">
                            <MarkdownMath content={cf.title} inline className="text-slate-900" />
                          </div>
                          <MarkdownMath content={cf.formula} compact />
                          <div className="text-xs text-slate-700">
                            <span className="font-semibold text-sky-900">人话：</span>
                            <MarkdownMath content={cf.oneLineRead} inline className="text-slate-700" />
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {activeUnitGuide.symbolGlossary.map((item, idx) => (
                        <div key={idx} className="rounded-lg border border-slate-200 bg-slate-50/50 p-3 flex items-start gap-2.5 text-xs">
                          <span className="shrink-0 rounded border border-slate-200 bg-white px-2 py-0.5 font-semibold text-sky-900">
                            <MarkdownMath content={item.symbol} inline />
                          </span>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900">
                              <MarkdownMath content={item.plainName} inline className="text-slate-900" />
                            </div>
                            <div className="text-slate-600 mt-0.5">
                              <MarkdownMath content={item.meaning} inline className="text-slate-600" />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/30 p-4 space-y-2">
                      <div className="text-xs font-semibold text-emerald-900">
                        <MarkdownMath content={activeUnitGuide.warmupExample.title} inline className="text-emerald-900" />
                      </div>
                      <MarkdownMath content={activeUnitGuide.warmupExample.setup} compact />
                      <ol className="list-decimal pl-5 space-y-1 text-xs text-slate-700">
                        {activeUnitGuide.warmupExample.steps.map((s, i) => (
                          <li key={i}>
                            <MarkdownMath content={s} inline className="text-slate-700" />
                          </li>
                        ))}
                      </ol>
                    </div>
                  </section>
                )}

                <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
                  {activeUnit.widgetId && <InteractiveWidgetHost widgetId={activeUnit.widgetId} />}

                  <MarkdownMath content={cleanAcademicJargon(activeUnit.formalContent)} />

                  {activeUnit.workedExample && (
                    <WorkedExampleBox
                      unitId={activeUnit.id}
                      example={activeUnit.workedExample}
                      onAskAI={(prompt) => onAskAI(prompt, `${activeChapter.code} 考试母题`)}
                    />
                  )}

                  {activeUnit.memoryCards && activeUnit.memoryCards.length > 0 && (
                    <FormulaClozeDeck unitId={activeUnit.id} cards={activeUnit.memoryCards} />
                  )}

                  {activeUnit.boundaryTraps.length > 0 && (
                    <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50/50 p-4 space-y-2.5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                        <AlertCircle className="h-4 w-4 text-amber-700" />
                        闭卷考试高频避坑
                      </div>
                      <ul className="space-y-2 text-sm text-amber-950/90 list-disc pl-5">
                        {activeUnit.boundaryTraps.map((trap, idx) => (
                          <li key={idx}>
                            <MarkdownMath content={cleanAcademicJargon(trap)} compact />
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                    <button
                      type="button"
                      onClick={() => onToggleUnitComplete(activeChapter, activeUnit)}
                      className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                        isUnitCompleted
                          ? 'border border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                          : 'bg-sky-700 text-white hover:bg-sky-800'
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {isUnitCompleted ? '已加入遗忘曲线复习队列（点击取消）' : '标记已学懂 · 加入遗忘曲线复习'}
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setTab('feynman')}
                        className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        下一步：费曼输出检验 →
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('practice')}
                        className="rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                      >
                        直接去刷闭卷题 →
                      </button>
                    </div>
                  </div>
                </section>
              </div>
            ))}

        {/* TAB 2: Feynman Output */}
        {tab === 'feynman' && (
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-editorial text-lg font-bold text-slate-950">费曼输出检验：讲给外行听</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  合上课件，用你自己的话和关键公式复述下面问题；写不顺畅的地方，就是闭卷考试真正会卡壳的认知边界。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRubric((v) => !v)}
                className="text-xs font-medium text-sky-700 hover:text-sky-900 cursor-pointer"
              >
                {showRubric ? '隐藏评分要点' : '偷看核心得分点'}
              </button>
            </div>

            <div className="rounded-lg border border-sky-200 bg-sky-50/40 p-4">
              <MarkdownMath content={activeUnit.feynmanPrompt} />
            </div>

            {showRubric && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1.5">
                <div className="font-semibold text-slate-800">过关要点核对：</div>
                <ul className="list-disc pl-5 space-y-1 text-slate-600">
                  {activeUnit.feynmanRubric.map((pt, i) => (
                    <li key={i}>
                      <MarkdownMath content={pt} inline className="text-slate-600" />
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <MathInputEditor
              id={`feynman-${activeUnit.id}`}
              label="你的费曼讲解笔记（支持手写推导图）"
              value={feynmanText}
              onChange={(val) => setFeynmanDrafts((prev) => ({ ...prev, [activeUnit.id]: val }))}
              images={unitFeynmanImages}
              onImagesChange={(nextImgs) =>
                setFeynmanImages((prev) => ({ ...prev, [activeUnit.id]: nextImgs }))
              }
              rows={6}
              placeholder="试着用大白话 + 核心 LaTeX 公式写出你的理解，例如：因为 $D(p\\|q)\\ge 0$... 也可直接 Ctrl+V 粘贴手写草稿纸"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={feynmanGrading || (!feynmanText.trim() && unitFeynmanImages.length === 0)}
                  onClick={handleFeynmanAIGrade}
                  className="inline-flex items-center gap-1.5 rounded-md bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-45 cursor-pointer"
                >
                  {feynmanGrading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                  {feynmanGrading ? 'AI 诊断漏洞中...' : 'AI 费曼漏洞评估与打分'}
                </button>
                <button
                  type="button"
                  disabled={!feynmanText.trim()}
                  onClick={() => onSaveFeynman(activeUnit.id, feynmanText)}
                  className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-45 cursor-pointer"
                >
                  仅保存费曼笔记
                </button>
              </div>

              {savedFeynman && (
                <span className="text-xs text-emerald-700 font-medium">
                  已保存于 {new Date(savedFeynman.submittedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
                </span>
              )}
            </div>

            {feynmanError && (
              <div className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                {feynmanError}
              </div>
            )}

            {/* Feynman AI Evaluation Output */}
            {(feynmanThinking || savedFeynman?.aiFeedback) && (
              <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-4 space-y-3">
                {(feynmanThinking || savedFeynman?.aiFeedback?.thinking) && (
                  <div className="rounded border border-slate-200 bg-white">
                    <button
                      type="button"
                      aria-expanded={feynmanThinkOpen}
                      onClick={() => setFeynmanThinkOpen((v) => !v)}
                      className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium text-slate-600 cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {feynmanThinkOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                        AI 费曼评审思考过程
                      </span>
                      <span className="text-[11px] text-slate-400">展开/收起</span>
                    </button>
                    {feynmanThinkOpen && (
                      <div className="border-t border-slate-100 p-3 text-xs text-slate-600">
                        <MarkdownMath content={feynmanThinking || savedFeynman?.aiFeedback?.thinking || ''} compact />
                      </div>
                    )}
                  </div>
                )}

                {savedFeynman?.aiFeedback && (
                  <div className="space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-900">
                        费曼清晰度评分：<span className="font-mono">{savedFeynman.aiFeedback.score} / 100</span>
                      </span>
                      <span className={savedFeynman.aiFeedback.passed ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'}>
                        {savedFeynman.aiFeedback.passed ? '真懂过关' : '存在模糊区 · 建议补全'}
                      </span>
                    </div>
                    <div className="text-slate-700 leading-relaxed">
                      <strong className="text-slate-900">核心诊断：</strong>
                      <MarkdownMath content={savedFeynman.aiFeedback.masteryGap} inline className="text-slate-700" />
                    </div>
                    {(savedFeynman.aiFeedback.strengths.length > 0 || savedFeynman.aiFeedback.weaknesses.length > 0) && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                        {savedFeynman.aiFeedback.strengths.length > 0 && (
                          <div className="rounded border border-emerald-200/80 bg-emerald-50/40 p-2.5">
                            <div className="font-semibold text-emerald-900 mb-1">讲透的亮点</div>
                            <ul className="list-disc pl-4 space-y-1 text-emerald-900/90">
                              {savedFeynman.aiFeedback.strengths.map((s, i) => (
                                <li key={i}>
                                  <MarkdownMath content={s} inline className="text-emerald-900/90" />
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {savedFeynman.aiFeedback.weaknesses.length > 0 && (
                          <div className="rounded border border-rose-200/80 bg-rose-50/40 p-2.5">
                            <div className="font-semibold text-rose-900 mb-1">逻辑跳跃/待补全</div>
                            <ul className="list-disc pl-4 space-y-1 text-rose-900/90">
                              {savedFeynman.aiFeedback.weaknesses.map((w, i) => (
                                <li key={i}>
                                  <MarkdownMath content={w} inline className="text-rose-900/90" />
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                    {savedFeynman.aiFeedback.idealAnswerSummary && (
                      <div className="rounded border border-slate-200 bg-white p-2.5">
                        <div className="font-semibold text-slate-800 mb-1">费曼满分表达范本</div>
                        <MarkdownMath content={savedFeynman.aiFeedback.idealAnswerSummary} compact />
                      </div>
                    )}
                    {savedFeynman.aiFeedback.suggestedNextStep && (
                      <div className="text-slate-600 leading-relaxed">
                        <strong className="text-slate-800">下一步巩固：</strong>
                        <MarkdownMath content={savedFeynman.aiFeedback.suggestedNextStep} inline className="text-slate-600" />
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: Closed-Book Practice */}
        {tab === 'practice' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3">
              <div className="text-xs text-slate-600">
                本单元精选 <strong className="text-slate-900">{activeChapter.exercises.length}</strong> 道闭卷高频题（选择、计算与证明），答错或 AI 批改低于 75 分将<strong className="text-rose-700">自动收入错题本</strong>。
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => setShowAllChapterExercises(true)}
                  className={`rounded px-2.5 py-1 font-medium cursor-pointer ${
                    showAllChapterExercises ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  本章全部 ({activeChapter.exercises.length})
                </button>
                <button
                  type="button"
                  onClick={() => setShowAllChapterExercises(false)}
                  className={`rounded px-2.5 py-1 font-medium cursor-pointer ${
                    !showAllChapterExercises ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  仅当前小节
                </button>
              </div>
            </div>

            <div className="space-y-4">
              {visibleExercises.map((ex) => (
                <ExerciseCard
                  key={ex.id}
                  exercise={ex}
                  chapterCode={activeChapter.code}
                  attempt={state.attempts[ex.id]}
                  mistake={state.mistakes[ex.id]}
                  aiConfig={aiConfig}
                  onOutcome={onExerciseOutcome}
                  onAskAI={onAskAI}
                  onOpenAIConfig={onOpenAIConfig}
                />
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
    </>
  );
};
