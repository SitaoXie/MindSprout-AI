import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Compass,
  Eye,
  EyeOff,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { Chapter } from '../types/learning';
import type {
  ExamPaper,
  ExamPaperGrade,
  ExamPaperRecord,
  ExamQuestion,
  ExamUserAnswer,
} from '../types/exam';
import {
  ALL_EXAM_PAPERS,
  CHAPTER_EXAM_PAPERS,
  COMPREHENSIVE_GRAND_PAPER,
} from '../data/exams';
import { buildExamQuestionAskAIPrompt } from '../utils/aiPrompts';
import {
  buildPaperFormulaSheet,
  gradeExamPaper,
  gradeExamQuestion,
  loadExamRecords,
  saveExamRecord,
} from '../utils/examEngine';
import { FormulaSideSheet } from './FormulaSideSheet';
import { MarkdownMath } from './MarkdownMath';
import { TeacherQuestionBankStudio } from './TeacherQuestionBankStudio';
import { TEACHER_QUESTIONS } from '../utils/teacherBank';
import type { TeacherQuestion } from '../types/teacherBank';

interface SemiOpenExamStudioProps {
  chapters: Chapter[];
  onAskAI: (prompt: string, contextLabel: string) => void;
  onSendToAgentTutor?: (missionPrompt: string) => void;
  onActiveTeacherQuestionChange?: (
    active: { question: TeacherQuestion; draft?: string } | null,
  ) => void;
}

const QUESTION_TYPE_LABEL: Record<ExamQuestion['type'], string> = {
  numeric: '数值手算',
  choice: '单选题',
  multi: '多选题',
};

export const SemiOpenExamStudio: React.FC<SemiOpenExamStudioProps> = ({
  chapters,
  onAskAI,
  onSendToAgentTutor,
  onActiveTeacherQuestionChange,
}) => {
  const [hubTab, setHubTab] = useState<'papers' | 'teacher-bank'>('papers');
  const [records, setRecords] = useState<Record<string, ExamPaperRecord>>(() =>
    loadExamRecords()
  );
  const [activePaperId, setActivePaperId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, ExamUserAnswer>>({});
  const [checkedQuestionIds, setCheckedQuestionIds] = useState<Record<string, boolean>>({});
  const [paperGrade, setPaperGrade] = useState<ExamPaperGrade | null>(null);
  const [semiOpenMode, setSemiOpenMode] = useState<boolean>(true);
  const [mobileFormulaOpen, setMobileFormulaOpen] = useState<boolean>(false);
  const [formulaChapterFilter, setFormulaChapterFilter] = useState<string>('all');
  const [highlightedFormulaRef, setHighlightedFormulaRef] = useState<string | null>(null);
  const [retryWrongOnlyIds, setRetryWrongOnlyIds] = useState<string[] | null>(null);

  const activePaper: ExamPaper | null = useMemo(
    () => ALL_EXAM_PAPERS.find((p) => p.id === activePaperId) ?? null,
    [activePaperId]
  );

  const formulaGroups = useMemo(() => {
    if (!activePaper) return [];
    return buildPaperFormulaSheet(activePaper, chapters);
  }, [activePaper, chapters]);

  const completedPapersCount = useMemo(
    () => ALL_EXAM_PAPERS.filter((p) => Boolean(records[p.id])).length,
    [records]
  );

  const totalQuestionsCount = useMemo(
    () => ALL_EXAM_PAPERS.reduce((sum, p) => sum + p.questions.length, 0),
    []
  );

  const avgBestPct = useMemo(() => {
    const done = ALL_EXAM_PAPERS.map((p) => records[p.id]).filter(
      (r): r is ExamPaperRecord => Boolean(r)
    );
    if (done.length === 0) return null;
    const sum = done.reduce((acc, r) => acc + r.bestPct, 0);
    return Math.round(sum / done.length);
  }, [records]);

  const groupedChaptersByStage = useMemo(() => {
    const stageMap = new Map<
      string,
      {
        stageTitle: string;
        items: {
          chapter: Chapter;
          paperA?: ExamPaper;
          paperB?: ExamPaper;
        }[];
      }
    >();

    for (const ch of chapters) {
      if (ch.isCustom) continue;
      const paperA = CHAPTER_EXAM_PAPERS.find(
        (p) => p.chapterId === ch.id && p.kind === 'chapter-a'
      );
      const paperB = CHAPTER_EXAM_PAPERS.find(
        (p) => p.chapterId === ch.id && p.kind === 'chapter-b'
      );
      if (!paperA && !paperB) continue;

      if (!stageMap.has(ch.moduleId)) {
        stageMap.set(ch.moduleId, {
          stageTitle: ch.moduleTitle,
          items: [],
        });
      }
      stageMap.get(ch.moduleId)!.items.push({ chapter: ch, paperA, paperB });
    }

    return Array.from(stageMap.values());
  }, [chapters]);

  const handleOpenPaper = (paper: ExamPaper) => {
    setActivePaperId(paper.id);
    setAnswers({});
    setCheckedQuestionIds({});
    setPaperGrade(null);
    setRetryWrongOnlyIds(null);
    setHighlightedFormulaRef(null);
    setFormulaChapterFilter(
      paper.chapterIdsIncluded.length === 1 ? paper.chapterIdsIncluded[0] : 'all'
    );
    setMobileFormulaOpen(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleBackToHub = () => {
    setActivePaperId(null);
    setPaperGrade(null);
    setRetryWrongOnlyIds(null);
    setHighlightedFormulaRef(null);
  };

  const handleNumericChange = (qId: string, val: string) => {
    setAnswers((prev) => ({
      ...prev,
      [qId]: {
        ...prev[qId],
        numericInput: val,
      },
    }));
    // Clear prior check on this question when user edits
    if (checkedQuestionIds[qId]) {
      setCheckedQuestionIds((prev) => {
        const next = { ...prev };
        delete next[qId];
        return next;
      });
    }
  };

  const handleToggleOption = (q: ExamQuestion, optionId: string) => {
    setAnswers((prev) => {
      const current = prev[q.id]?.selectedOptionIds ?? [];
      let nextSelected: string[];
      if (q.type === 'choice') {
        nextSelected = [optionId];
      } else {
        nextSelected = current.includes(optionId)
          ? current.filter((id) => id !== optionId)
          : [...current, optionId];
      }
      return {
        ...prev,
        [q.id]: {
          ...prev[q.id],
          selectedOptionIds: nextSelected,
        },
      };
    });
    if (checkedQuestionIds[q.id]) {
      setCheckedQuestionIds((prev) => {
        const next = { ...prev };
        delete next[q.id];
        return next;
      });
    }
  };

  const handleCheckSingleQuestion = (qId: string) => {
    setCheckedQuestionIds((prev) => ({
      ...prev,
      [qId]: true,
    }));
  };

  const handleSubmitPaper = () => {
    if (!activePaper) return;
    const grade = gradeExamPaper(activePaper, answers);
    setPaperGrade(grade);
    const allChecked: Record<string, boolean> = {};
    for (const q of activePaper.questions) {
      allChecked[q.id] = true;
    }
    setCheckedQuestionIds(allChecked);
    setRetryWrongOnlyIds(null);
    setRecords((prev) => saveExamRecord(prev, grade));
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleRetryWholePaper = () => {
    setAnswers({});
    setCheckedQuestionIds({});
    setPaperGrade(null);
    setRetryWrongOnlyIds(null);
    setHighlightedFormulaRef(null);
  };

  const handleRetryWrongOnly = () => {
    if (!activePaper || !paperGrade) return;
    const wrongIds = activePaper.questions
      .filter((q) => !paperGrade.perQuestion[q.id]?.correct)
      .map((q) => q.id);

    if (wrongIds.length === 0) return;

    setAnswers((prev) => {
      const next = { ...prev };
      for (const id of wrongIds) {
        delete next[id];
      }
      return next;
    });
    setCheckedQuestionIds((prev) => {
      const next = { ...prev };
      for (const id of wrongIds) {
        delete next[id];
      }
      return next;
    });
    setPaperGrade(null);
    setRetryWrongOnlyIds(wrongIds);
  };

  const handleLocateFormula = (q: ExamQuestion) => {
    setSemiOpenMode(true);
    setMobileFormulaOpen(true);
    setHighlightedFormulaRef(`${q.chapterCode} · ${q.formulaRef}`);
    if (activePaper && activePaper.chapterIdsIncluded.length > 1) {
      setFormulaChapterFilter(q.chapterId);
    }
  };

  // ==================== HUB VIEW: PAPERS + 1044 TEACHER QUESTION BANK ====================
  if (!activePaper) {
    const grandRecord = records[COMPREHENSIVE_GRAND_PAPER.id];

    return (
      <main className="mx-auto max-w-[1380px] px-4 sm:px-6 py-6 space-y-6">
        {/* Top 2-Mode Switcher: Semi-Open Papers vs 1,044 Teacher Exercise Bank */}
        <div
          role="tablist"
          aria-label="刷卷与题库模式切换"
          className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/80 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={hubTab === 'papers'}
            onClick={() => setHubTab('papers')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              hubTab === 'papers'
                ? 'bg-white text-slate-950 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ClipboardCheck className="h-3.5 w-3.5 text-sky-700" />
            <span>半开卷试卷（{ALL_EXAM_PAPERS.length} 套）</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={hubTab === 'teacher-bank'}
            onClick={() => setHubTab('teacher-bank')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              hubTab === 'teacher-bank'
                ? 'bg-white text-slate-950 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 text-sky-700" />
            <span>老师练习题库（{TEACHER_QUESTIONS.length} 题精校版）</span>
          </button>
        </div>

        {hubTab === 'teacher-bank' ? (
          <TeacherQuestionBankStudio
            onAskAI={onAskAI}
            onSendToAgentTutor={onSendToAgentTutor}
            onActiveTeacherQuestionChange={onActiveTeacherQuestionChange}
          />
        ) : (
          <>
        {/* Compact Page Header */}
        <section className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-sky-800">
              <ClipboardCheck className="h-4 w-4" />
              <span>
                半开卷速成刷卷台 · 共 {ALL_EXAM_PAPERS.length} 套独立试卷 · {totalQuestionsCount} 道即时判分题
              </span>
            </div>
            <h1 className="font-editorial text-2xl sm:text-[26px] font-bold tracking-tight text-slate-950">
              公式放手边，边算边拿即时反馈
            </h1>
            <p className="text-sm text-slate-600 max-w-2xl">
              每一章配 <strong>A 卷（基础套公式手算）</strong> 与 <strong>B 卷（陷阱与变式进阶）</strong>，外加 1 张覆盖 {COMPREHENSIVE_GRAND_PAPER.chapterCode} 的全课大串记综合卷。做题时右侧常驻公式对照栏，填完数字回车即可秒判对错。
            </p>
          </div>

          <div className="flex items-center gap-6 text-right">
            <div>
              <div className="text-[11px] font-medium text-slate-500">已刷套数</div>
              <div className="font-mono text-xl font-bold text-slate-950 tabular-nums">
                {completedPapersCount}
                <span className="text-sm font-normal text-slate-400"> / {ALL_EXAM_PAPERS.length}</span>
              </div>
            </div>
            <div className="h-8 w-px bg-slate-200" />
            <div>
              <div className="text-[11px] font-medium text-slate-500">已刷平均最佳</div>
              <div className="font-mono text-xl font-bold text-sky-800 tabular-nums">
                {avgBestPct !== null ? `${avgBestPct}%` : '—'}
              </div>
            </div>
          </div>
        </section>

        {/* Featured Full-Course Comprehensive Grand Paper */}
        <section
          aria-label="全课总串记综合大卷"
          className="rounded-xl border border-slate-900 bg-slate-950 text-white p-5 sm:p-6 shadow-sm"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2 max-w-3xl">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-sky-300 font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <Award className="h-3.5 w-3.5" />
                  总串记收官大卷
                </span>
                <span className="text-slate-600">·</span>
                <span className="font-mono">
                  {COMPREHENSIVE_GRAND_PAPER.chapterCode} 全 {COMPREHENSIVE_GRAND_PAPER.chapterIdsIncluded.length} 章覆盖
                </span>
                <span className="text-slate-600">·</span>
                <span className="font-mono">{COMPREHENSIVE_GRAND_PAPER.questions.length} 题 / 100 分</span>
                <span className="text-slate-600">·</span>
                <span className="inline-flex items-center gap-1 text-slate-300">
                  <Clock className="h-3 w-3" />
                  约 {COMPREHENSIVE_GRAND_PAPER.estimatedMinutes} 分钟
                </span>
              </div>
              <h2 className="font-editorial text-xl sm:text-2xl font-bold tracking-tight text-white">
                {COMPREHENSIVE_GRAND_PAPER.title}
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                {COMPREHENSIVE_GRAND_PAPER.subtitle}。右侧公式栏支持按 {COMPREHENSIVE_GRAND_PAPER.chapterCode} 章节一键切换与定位，适合考前一次串完所有核心公式。
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 shrink-0">
              {grandRecord && (
                <div className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-right">
                  <div className="text-[11px] text-slate-400">历史最佳</div>
                  <div className="font-mono text-lg font-bold text-emerald-400 tabular-nums">
                    {grandRecord.bestScore} / {grandRecord.maxScore}
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={() => handleOpenPaper(COMPREHENSIVE_GRAND_PAPER)}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-sky-500 transition-colors cursor-pointer"
              >
                <span>{grandRecord ? '再刷全课综合卷' : '开始半开卷大串记'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </section>

        {/* 10 Chapters × (A Paper + B Paper) Grouped by Stage */}
        <div className="space-y-7">
          {groupedChaptersByStage.map((stage) => (
            <section key={stage.stageTitle} className="space-y-3">
              <h2 className="text-sm font-bold text-slate-800 tracking-tight flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-sky-700" />
                <span>{stage.stageTitle}</span>
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {stage.items.map(({ chapter, paperA, paperB }) => (
                  <div
                    key={chapter.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs flex flex-col justify-between gap-3.5"
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="flex items-baseline gap-2 min-w-0">
                          <span className="font-mono text-xs font-bold text-sky-800 shrink-0">
                            {chapter.code}
                          </span>
                          <h3 className="text-[15px] font-bold text-slate-950 truncate">
                            {chapter.title}
                          </h3>
                        </div>
                        <span className="text-[11px] text-slate-400 font-mono shrink-0">
                          2 套卷 · {(paperA?.questions.length ?? 0) + (paperB?.questions.length ?? 0)} 题
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 line-clamp-1">
                        {chapter.subtitle}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {[paperA, paperB].map((paper) => {
                        if (!paper) return null;
                        const rec = records[paper.id];
                        const isA = paper.kind === 'chapter-a';
                        return (
                          <button
                            key={paper.id}
                            type="button"
                            onClick={() => handleOpenPaper(paper)}
                            className="group rounded-lg border border-slate-200 bg-slate-50/60 hover:bg-sky-50/60 hover:border-sky-300 px-3 py-2.5 text-left transition-colors cursor-pointer flex flex-col justify-between gap-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`text-xs font-bold ${
                                  isA ? 'text-slate-900' : 'text-sky-900'
                                }`}
                              >
                                {isA ? 'A 卷 · 基础手算' : 'B 卷 · 进阶陷阱'}
                              </span>
                              {rec ? (
                                <span
                                  className={`font-mono text-[11px] font-bold tabular-nums ${
                                    rec.bestPct >= 80 ? 'text-emerald-700' : 'text-amber-700'
                                  }`}
                                >
                                  {rec.bestScore}/{rec.maxScore}
                                </span>
                              ) : (
                                <span className="font-mono text-[11px] text-slate-400 group-hover:text-sky-700">
                                  开刷 →
                                </span>
                              )}
                            </div>
                            <div className="text-[11.5px] text-slate-600 leading-snug line-clamp-2">
                              <MarkdownMath content={paper.subtitle} inline />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
          </>
        )}
      </main>
    );
  }

  // ==================== ACTIVE SPLIT-SCREEN EXAM WORKBENCH ====================
  const visibleQuestions = retryWrongOnlyIds
    ? activePaper.questions.filter((q) => retryWrongOnlyIds.includes(q.id))
    : activePaper.questions;

  const liveAnsweredCount = activePaper.questions.filter((q) => {
    const ans = answers[q.id];
    if (q.type === 'numeric') return Boolean(ans?.numericInput?.trim());
    return Boolean(ans?.selectedOptionIds && ans.selectedOptionIds.length > 0);
  }).length;

  const wrongCountAfterGrade = paperGrade
    ? activePaper.questions.filter((q) => !paperGrade.perQuestion[q.id]?.correct).length
    : 0;

  return (
    <main className="mx-auto max-w-[1380px] px-4 sm:px-6 py-5 space-y-5">
      {/* Top Workbench Action Bar */}
      <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={handleBackToHub}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-950 transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>返回试卷库</span>
          </button>

          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
              <span className="font-mono font-bold text-sky-800 whitespace-nowrap">
                {activePaper.chapterCode}
              </span>
              <span>·</span>
              <span className="whitespace-nowrap">{activePaper.focusTag}</span>
              <span>·</span>
              <span className="font-mono tabular-nums whitespace-nowrap">
                已答 {liveAnsweredCount} / {activePaper.questions.length}
              </span>
            </div>
            <h1 className="text-sm sm:text-base font-bold text-slate-950 leading-snug sm:truncate">
              <MarkdownMath content={activePaper.title} inline />
            </h1>
          </div>
        </div>

        {/* Mode Switch: Semi-Open vs Closed-Book + Mobile Formula Drawer Button */}
        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="开卷模式切换"
            className="inline-flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5"
          >
            <button
              type="button"
              aria-pressed={semiOpenMode}
              onClick={() => setSemiOpenMode(true)}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                semiOpenMode
                  ? 'bg-white text-slate-950 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Eye className="h-3.5 w-3.5 text-sky-700" />
              <span>半开卷（显示公式）</span>
            </button>
            <button
              type="button"
              aria-pressed={!semiOpenMode}
              onClick={() => {
                setSemiOpenMode(false);
                setMobileFormulaOpen(false);
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                !semiOpenMode
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <EyeOff className="h-3.5 w-3.5" />
              <span>闭卷冲刺</span>
            </button>
          </div>

          {semiOpenMode && (
            <button
              type="button"
              aria-expanded={mobileFormulaOpen}
              onClick={() => setMobileFormulaOpen((v) => !v)}
              className="lg:hidden inline-flex items-center gap-1.5 rounded-md border border-sky-300 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-900 hover:bg-sky-100 cursor-pointer"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>{mobileFormulaOpen ? '收起公式栏' : '展开公式对照栏'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Collapsible Formula Sheet Drawer (< lg) */}
      {semiOpenMode && mobileFormulaOpen && (
        <div className="lg:hidden">
          <FormulaSideSheet
            groups={formulaGroups}
            activeChapterFilter={formulaChapterFilter}
            onSelectChapterFilter={setFormulaChapterFilter}
            highlightedFormulaRef={highlightedFormulaRef}
          />
        </div>
      )}

      {/* Graded Result Summary Banner */}
      {paperGrade && (
        <section
          aria-label="交卷成绩单"
          className={`rounded-xl border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 ${
            paperGrade.pct >= 80
              ? 'border-emerald-200 bg-emerald-50/70'
              : 'border-amber-200 bg-amber-50/70'
          }`}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              {paperGrade.pct >= 80 ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0" />
              ) : (
                <Award className="h-5 w-5 text-amber-700 shrink-0" />
              )}
              <span className="text-base font-bold text-slate-950 font-mono tabular-nums">
                本卷得分：{paperGrade.totalScore} / {paperGrade.maxScore}（{paperGrade.pct}%）
              </span>
              <span className="text-xs font-semibold text-slate-600">
                · 答对 {paperGrade.correctCount} / {paperGrade.totalCount} 题
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-700">
              {paperGrade.pct === 100
                ? '满分过关！这套公式的代入直觉已经彻底跑顺了，建议切「闭卷冲刺」或直接开下一卷。'
                : paperGrade.pct >= 80
                  ? '节奏非常稳！把错掉的那几道对照解析复盘一次，点击「只重做错题」立刻封口。'
                  : '别急，半开卷的价值就是靠即时纠偏建立条件反射——对照每题对应的公式再重做错题一遍，印象最深。'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {wrongCountAfterGrade > 0 && (
              <button
                type="button"
                onClick={handleRetryWrongOnly}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-800 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>只重做错题（{wrongCountAfterGrade} 题）</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleRetryWholePaper}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <span>整卷重刷</span>
            </button>
          </div>
        </section>
      )}

      {/* Retry Wrong Only Notice */}
      {retryWrongOnlyIds && (
        <div className="rounded-lg border border-sky-200 bg-sky-50/70 px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-sky-950">
          <span>
            <strong>错题回炉模式：</strong>当前仅显示上次未答对的{' '}
            <span className="font-mono font-bold">{retryWrongOnlyIds.length}</span> 道题，全部攻克后可交卷刷新成绩。
          </span>
          <button
            type="button"
            onClick={() => setRetryWrongOnlyIds(null)}
            className="font-semibold text-sky-800 underline hover:text-sky-950 cursor-pointer shrink-0"
          >
            显示全部题目
          </button>
        </div>
      )}

      {/* Main Split-Screen Workspace */}
      <div
        className={
          semiOpenMode
            ? 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'
            : 'max-w-3xl mx-auto space-y-4'
        }
      >
        {/* Left Column: Exam Questions */}
        <div className={semiOpenMode ? 'lg:col-span-7 space-y-4' : 'space-y-4'}>
          {visibleQuestions.map((q) => {
            const globalIndex =
              activePaper.questions.findIndex((item) => item.id === q.id) + 1;
            const userAns = answers[q.id];
            const isChecked = Boolean(checkedQuestionIds[q.id] || paperGrade);
            const qGrade = isChecked
              ? (paperGrade?.perQuestion[q.id] ?? gradeExamQuestion(q, userAns))
              : null;

            return (
              <article
                key={q.id}
                aria-label={`第 ${globalIndex} 题`}
                className={`rounded-xl border bg-white p-4 sm:p-5 transition-colors ${
                  qGrade
                    ? qGrade.correct
                      ? 'border-emerald-300'
                      : 'border-rose-300'
                    : 'border-slate-200'
                }`}
              >
                {/* Question Meta Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-slate-950">
                      第 {globalIndex} 题
                    </span>
                    <span className="text-slate-300">·</span>
                    <span className="font-mono font-semibold text-sky-800">
                      {q.chapterCode}
                    </span>
                    <span className="text-slate-300">·</span>
                    <span className="text-slate-600 font-medium">
                      {QUESTION_TYPE_LABEL[q.type]}
                    </span>
                    <span className="text-slate-300">·</span>
                    <span className="font-mono text-slate-500">{q.points} 分</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleLocateFormula(q)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-900 cursor-pointer"
                  >
                    <Compass className="h-3.5 w-3.5" />
                    <span>定位对应公式</span>
                  </button>
                </div>

                {/* Question Prompt */}
                <div className="mt-3 text-slate-900">
                  <MarkdownMath content={q.prompt} />
                </div>

                {/* Input / Options Area */}
                {q.type === 'numeric' ? (
                  <div className="mt-4 flex flex-wrap items-center gap-2.5">
                    <div className="relative flex-1 min-w-[200px] max-w-sm">
                      <label htmlFor={`input-${q.id}`} className="sr-only">
                        第 {globalIndex} 题数值答案
                      </label>
                      <input
                        id={`input-${q.id}`}
                        type="text"
                        inputMode="decimal"
                        value={userAns?.numericInput ?? ''}
                        onChange={(e) => handleNumericChange(q.id, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleCheckSingleQuestion(q.id);
                          }
                        }}
                        placeholder={q.placeholder ?? '请输入计算结果（支持小数、分数或负数）'}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 pr-20 font-mono text-sm text-slate-950 placeholder:font-sans placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-100"
                      />
                      {q.unitHint && (
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-400">
                          {q.unitHint}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCheckSingleQuestion(q.id)}
                      className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-800 transition-colors cursor-pointer"
                    >
                      核对本题
                    </button>
                  </div>
                ) : (
                  <div className="mt-3.5 space-y-2">
                    {(q.options ?? []).map((opt) => {
                      const selected = (userAns?.selectedOptionIds ?? []).includes(opt.id);
                      const isCorrectOpt = (q.correctOptionIds ?? []).includes(opt.id);

                      let optStyle =
                        'border-slate-200 bg-slate-50/50 text-slate-800 hover:border-sky-300 hover:bg-sky-50/40';
                      if (isChecked && isCorrectOpt) {
                        optStyle = 'border-emerald-400 bg-emerald-50/80 text-emerald-950';
                      } else if (isChecked && selected && !isCorrectOpt) {
                        optStyle = 'border-rose-400 bg-rose-50/80 text-rose-950';
                      } else if (selected) {
                        optStyle = 'border-sky-600 bg-sky-50/80 text-sky-950';
                      }

                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => handleToggleOption(q, opt.id)}
                          className={`flex w-full items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors cursor-pointer ${optStyle}`}
                        >
                          <span
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded text-xs font-mono font-bold ${
                              selected
                                ? 'bg-slate-900 text-white'
                                : 'border border-slate-300 bg-white text-slate-700'
                            }`}
                          >
                            {opt.id}
                          </span>
                          <span className="flex-1 min-w-0 leading-relaxed">
                            <MarkdownMath content={opt.text} inline />
                          </span>
                        </button>
                      );
                    })}

                    <div className="pt-1 flex items-center justify-between gap-2">
                      <span className="text-[11.5px] text-slate-500">
                        {q.type === 'multi' ? '可多选，选齐后点击核对' : '选择后点击核对立刻看解析'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCheckSingleQuestion(q.id)}
                        className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 transition-colors cursor-pointer"
                      >
                        核对本题
                      </button>
                    </div>
                  </div>
                )}

                {/* Instant Auto-Graded Feedback & Step-by-Step Breakdown */}
                {qGrade && (
                  <div
                    className={`mt-4 rounded-lg border px-3.5 py-3 space-y-2.5 text-xs sm:text-[13px] ${
                      qGrade.correct
                        ? 'border-emerald-200 bg-emerald-50/60 text-emerald-950'
                        : 'border-rose-200 bg-rose-50/60 text-rose-950'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-bold">
                        {qGrade.correct ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                        ) : (
                          <XCircle className="h-4 w-4 text-rose-700 shrink-0" />
                        )}
                        <span>
                          {qGrade.correct
                            ? `回答正确 · +${qGrade.score} 分`
                            : `回答有误 · 0 / ${qGrade.maxScore} 分`}
                        </span>
                      </div>
                      <div className="text-xs text-slate-700">
                        标准答案：
                        <strong className="text-slate-950">
                          <MarkdownMath content={q.displayAnswer} inline />
                        </strong>
                      </div>
                    </div>

                    <p className="text-slate-700 leading-relaxed">{qGrade.feedback}</p>

                    <div className="rounded border border-slate-200/80 bg-white/90 px-3 py-2.5 space-y-1.5 text-slate-800">
                      <div className="text-xs font-semibold text-sky-900">
                        对应公式：<MarkdownMath content={q.formulaRef} inline />
                      </div>
                      <ol className="list-decimal pl-4 space-y-1 text-xs sm:text-[13px] leading-relaxed">
                        {q.solutionSteps.map((step, sIdx) => (
                          <li key={sIdx}>
                            <MarkdownMath content={step} inline />
                          </li>
                        ))}
                      </ol>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          onAskAI(
                            buildExamQuestionAskAIPrompt({
                              paperTitle: activePaper.title,
                              questionIndex: globalIndex,
                              question: q,
                              userAnswer: userAns,
                            }),
                            `${activePaper.chapterCode} 刷卷第 ${globalIndex} 题`
                          );
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-sky-800 hover:text-sky-950 cursor-pointer"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>问 AI 讲透这题</span>
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}

          {/* Bottom Submit Bar */}
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-600">
              已完成{' '}
              <span className="font-mono font-bold text-slate-950 tabular-nums">
                {liveAnsweredCount} / {activePaper.questions.length}
              </span>{' '}
              题 · 交卷后自动保存本卷历史最高分
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleRetryWholePaper}
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                清空重做
              </button>
              <button
                type="button"
                onClick={handleSubmitPaper}
                className="rounded-lg bg-sky-700 px-5 py-2 text-xs sm:text-sm font-bold text-white hover:bg-sky-800 transition-colors cursor-pointer"
              >
                交卷出分
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Sticky Semi-Open-Book Formula Side Sheet (Desktop lg+) */}
        {semiOpenMode && (
          <div className="hidden lg:block lg:col-span-5 lg:sticky lg:top-20">
            <FormulaSideSheet
              groups={formulaGroups}
              activeChapterFilter={formulaChapterFilter}
              onSelectChapterFilter={setFormulaChapterFilter}
              highlightedFormulaRef={highlightedFormulaRef}
            />
          </div>
        )}
      </div>
    </main>
  );
};
