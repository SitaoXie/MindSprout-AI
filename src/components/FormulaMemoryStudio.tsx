import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  GitBranch,
  HelpCircle,
  Layers,
  RotateCcw,
  Search,
  Shuffle,
  Sparkles,
  Zap,
} from 'lucide-react';
import type { Chapter } from '../types/learning';
import type { FormulaCatalogItem, FormulaMasteryLevel, FormulaMasteryMap } from '../types/formula';
import { FORMULA_CHAINS, FORMULA_QUICK_CONSTANTS } from '../data/formulaChains';
import {
  buildMasterFormulaCatalog,
  computeFormulaStats,
  filterFormulaCatalog,
  getMasteryLevel,
  loadFormulaMastery,
  saveFormulaMastery,
  shuffleItems,
  updateFormulaMastery,
} from '../utils/formulaVault';
import { buildFormulaAskAIPrompt, buildFormulaChainAskAIPrompt } from '../utils/aiPrompts';
import { MarkdownMath } from './MarkdownMath';

type StudioMode = 'chains' | 'vault' | 'sprint';
type SprintScope = 'all' | 'weak' | 'chain' | 'chapter';

interface FormulaMemoryStudioProps {
  chapters: Chapter[];
  onAskAI: (prompt: string, contextLabel: string) => void;
  onJumpToUnit: (chapterId: string, unitId: string) => void;
}

const MASTERY_META: Record<
  FormulaMasteryLevel,
  { label: string; shortLabel: string; textClass: string; activeBtnClass: string }
> = {
  unseen: {
    label: '未记 / 不熟',
    shortLabel: '不熟',
    textClass: 'text-slate-500',
    activeBtnClass: 'bg-rose-50 border-rose-300 text-rose-800',
  },
  shaky: {
    label: '模糊需巩固',
    shortLabel: '模糊',
    textClass: 'text-amber-700',
    activeBtnClass: 'bg-amber-50 border-amber-300 text-amber-900',
  },
  mastered: {
    label: '已牢记',
    shortLabel: '已牢记',
    textClass: 'text-emerald-700',
    activeBtnClass: 'bg-emerald-50 border-emerald-300 text-emerald-900',
  },
};

export const FormulaMemoryStudio: React.FC<FormulaMemoryStudioProps> = ({
  chapters,
  onAskAI,
  onJumpToUnit,
}) => {
  const [mode, setMode] = useState<StudioMode>('chains');
  const [masteryMap, setMasteryMap] = useState<FormulaMasteryMap>(() => loadFormulaMastery());

  // Mode 1 (Chains) state
  const [activeChainId, setActiveChainId] = useState<string>(FORMULA_CHAINS[0].id);
  const [chainBlindMode, setChainBlindMode] = useState<boolean>(false);
  const [revealedChainSteps, setRevealedChainSteps] = useState<Record<string, boolean>>({});

  // Mode 2 (Vault) state
  const [vaultQuery, setVaultQuery] = useState<string>('');
  const [vaultChapter, setVaultChapter] = useState<string>('ALL');
  const [vaultMasteryFilter, setVaultMasteryFilter] = useState<'all' | FormulaMasteryLevel>('all');
  const [vaultBlindMode, setVaultBlindMode] = useState<boolean>(false);
  const [revealedVaultIds, setRevealedVaultIds] = useState<Record<string, boolean>>({});
  const [showConstants, setShowConstants] = useState<boolean>(false);

  // Mode 3 (Flashcard Sprint) state
  const [sprintScope, setSprintScope] = useState<SprintScope>('all');
  const [sprintChainId, setSprintChainId] = useState<string>(FORMULA_CHAINS[0].id);
  const [sprintChapterCode, setSprintChapterCode] = useState<string>(chapters[0]?.code ?? 'U01');
  const [sprintShuffled, setSprintShuffled] = useState<boolean>(false);
  const [sprintDeck, setSprintDeck] = useState<
    {
      id: string;
      chapterId: string;
      chapterCode: string;
      unitId: string;
      unitTitle: string;
      title: string;
      formula: string;
      clue: string;
      condition?: string;
      bridgeNote?: string;
    }[]
  >([]);
  const [sprintIdx, setSprintIdx] = useState<number>(0);
  const [sprintRevealed, setSprintRevealed] = useState<boolean>(false);
  const [sprintFinished, setSprintFinished] = useState<boolean>(false);
  const [sprintResults, setSprintResults] = useState<Record<string, FormulaMasteryLevel>>({});

  useEffect(() => {
    saveFormulaMastery(masteryMap);
  }, [masteryMap]);

  const catalog = useMemo(() => buildMasterFormulaCatalog(chapters), [chapters]);
  const stats = useMemo(() => computeFormulaStats(catalog, masteryMap), [catalog, masteryMap]);

  const activeChain = useMemo(
    () => FORMULA_CHAINS.find((c) => c.id === activeChainId) ?? FORMULA_CHAINS[0],
    [activeChainId],
  );

  const chapterCodeList = useMemo(
    () => [...chapters].sort((a, b) => a.order - b.order).map((ch) => ({ code: ch.code, title: ch.title })),
    [chapters],
  );

  const filteredVault = useMemo(
    () =>
      filterFormulaCatalog(
        catalog,
        {
          chapterCode: vaultChapter,
          masteryFilter: vaultMasteryFilter,
          query: vaultQuery,
        },
        masteryMap,
      ),
    [catalog, vaultChapter, vaultMasteryFilter, vaultQuery, masteryMap],
  );

  const groupedVault = useMemo(() => {
    const groups: {
      chapterId: string;
      chapterCode: string;
      chapterTitle: string;
      items: FormulaCatalogItem[];
    }[] = [];
    const byCode = new Map<string, (typeof groups)[number]>();

    for (const item of filteredVault) {
      let group = byCode.get(item.chapterCode);
      if (!group) {
        group = {
          chapterId: item.chapterId,
          chapterCode: item.chapterCode,
          chapterTitle: item.chapterTitle,
          items: [],
        };
        byCode.set(item.chapterCode, group);
        groups.push(group);
      }
      group.items.push(item);
    }
    return groups;
  }, [filteredVault]);

  const handleSetMastery = useCallback((id: string, level: FormulaMasteryLevel) => {
    setMasteryMap((prev) => updateFormulaMastery(prev, id, level));
  }, []);

  const buildSprintDeckFromScope = useCallback(
    (
      scope: SprintScope,
      chainId: string,
      chapterCode: string,
      shuffled: boolean,
      onlyIds?: Set<string>,
    ) => {
      let rawDeck: typeof sprintDeck = [];

      if (scope === 'chain') {
        const chain = FORMULA_CHAINS.find((c) => c.id === chainId) ?? FORMULA_CHAINS[0];
        rawDeck = chain.steps.map((step) => ({
          id: step.id,
          chapterId: step.chapterId,
          chapterCode: step.chapterCode,
          unitId: step.unitId,
          unitTitle: `${chain.indexLabel}. ${chain.shortTitle}`,
          title: step.title,
          formula: step.formula,
          clue: step.memoryHook,
          condition: step.examTrap,
          bridgeNote: step.bridgeToNext,
        }));
      } else {
        let items = catalog;
        if (scope === 'weak') {
          items = catalog.filter((item) => getMasteryLevel(masteryMap, item.id) !== 'mastered');
          if (items.length === 0) items = catalog;
        } else if (scope === 'chapter') {
          items = catalog.filter((item) => item.chapterCode === chapterCode);
        }

        rawDeck = items.map((item) => ({
          id: item.id,
          chapterId: item.chapterId,
          chapterCode: item.chapterCode,
          unitId: item.unitId,
          unitTitle: item.unitTitle,
          title: item.title,
          formula: item.formula,
          clue: item.plainRead,
          condition: item.condition,
        }));
      }

      if (onlyIds && onlyIds.size > 0) {
        rawDeck = rawDeck.filter((card) => onlyIds.has(card.id));
      }

      const finalDeck = shuffled ? shuffleItems(rawDeck) : rawDeck;
      setSprintDeck(finalDeck);
      setSprintIdx(0);
      setSprintRevealed(false);
      setSprintFinished(false);
      setSprintResults({});
    },
    [catalog, masteryMap],
  );

  // Initialize sprint deck when entering sprint mode for the first time
  useEffect(() => {
    if (mode === 'sprint' && sprintDeck.length === 0) {
      buildSprintDeckFromScope(sprintScope, sprintChainId, sprintChapterCode, sprintShuffled);
    }
  }, [mode, sprintDeck.length, sprintScope, sprintChainId, sprintChapterCode, sprintShuffled, buildSprintDeckFromScope]);

  const currentCard = sprintDeck[sprintIdx];

  const handleRateSprintCard = useCallback(
    (level: FormulaMasteryLevel) => {
      if (!currentCard) return;
      handleSetMastery(currentCard.id, level);
      setSprintResults((prev) => ({ ...prev, [currentCard.id]: level }));

      if (sprintIdx + 1 >= sprintDeck.length) {
        setSprintFinished(true);
      } else {
        setSprintIdx((i) => i + 1);
        setSprintRevealed(false);
      }
    },
    [currentCard, handleSetMastery, sprintIdx, sprintDeck.length],
  );

  // Keyboard shortcuts during flashcard sprint (Space to reveal, 1/2/3 to rate)
  useEffect(() => {
    if (mode !== 'sprint' || sprintFinished || !currentCard) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setSprintRevealed((v) => !v);
      } else if (sprintRevealed && e.key === '1') {
        e.preventDefault();
        handleRateSprintCard('unseen');
      } else if (sprintRevealed && e.key === '2') {
        e.preventDefault();
        handleRateSprintCard('shaky');
      } else if (sprintRevealed && e.key === '3') {
        e.preventDefault();
        handleRateSprintCard('mastered');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, sprintFinished, currentCard, sprintRevealed, handleRateSprintCard]);

  const handleLaunchChainSprint = (chainId: string) => {
    setSprintScope('chain');
    setSprintChainId(chainId);
    setSprintShuffled(false);
    setMode('sprint');
    buildSprintDeckFromScope('chain', chainId, sprintChapterCode, false);
  };

  const handleToggleChainBlind = () => {
    setChainBlindMode((prev) => {
      const next = !prev;
      setRevealedChainSteps({});
      return next;
    });
  };

  const handleToggleVaultBlind = () => {
    setVaultBlindMode((prev) => {
      const next = !prev;
      setRevealedVaultIds({});
      return next;
    });
  };

  const sprintSummary = useMemo(() => {
    let mastered = 0;
    let shaky = 0;
    let unseen = 0;
    for (const val of Object.values(sprintResults)) {
      if (val === 'mastered') mastered += 1;
      else if (val === 'shaky') shaky += 1;
      else unseen += 1;
    }
    return { mastered, shaky, unseen };
  }, [sprintResults]);

  const chainStepStats = useMemo(() => {
    const map: Record<string, { mastered: number; total: number }> = {};
    for (const chain of FORMULA_CHAINS) {
      let m = 0;
      for (const s of chain.steps) {
        if (getMasteryLevel(masteryMap, s.id) === 'mastered') m += 1;
      }
      map[chain.id] = { mastered: m, total: chain.steps.length };
    }
    return map;
  }, [masteryMap]);

  return (
    <div className="mx-auto max-w-[1380px] px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Studio Header — Clean typographic hierarchy, zero pill badges */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 font-medium">
              <span className="font-mono font-semibold text-sky-700">全课公式串记工作台</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">收录 {chapters.length} 章 / {stats.total} 条核心与闭卷公式</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums text-emerald-700 font-semibold">
                已牢记 {stats.mastered}/{stats.total} ({stats.masteredPct}%)
              </span>
              {stats.shaky > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums text-amber-700">模糊 {stats.shaky}</span>
                </>
              )}
            </div>
            <h1 className="font-editorial text-2xl sm:text-[26px] font-bold tracking-tight text-slate-950 text-balance">
              把全课公式串成 6 条推导链，不再孤立死记硬背
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              先按跨章演化链看懂“前一条公式如何一步推出后一条”，再切到全课总库或闪卡开启遮挡自测，把所有必背式子一次收齐吃透。
            </p>
          </div>

          {/* Primary Mode Switcher (Interactive segmented control) */}
          <div
            role="tablist"
            aria-label="公式串记学习模式"
            className="inline-flex flex-wrap sm:flex-nowrap items-center gap-1 rounded-lg bg-slate-100 p-1 shrink-0 self-start lg:self-end"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'chains'}
              onClick={() => setMode('chains')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                mode === 'chains'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" />
              <span>跨章演化链 (6)</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={mode === 'vault'}
              onClick={() => setMode('vault')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                mode === 'vault'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span className="tabular-nums">全课公式总库 ({stats.total})</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={mode === 'sprint'}
              onClick={() => {
                setMode('sprint');
                if (sprintDeck.length === 0) {
                  buildSprintDeckFromScope(sprintScope, sprintChainId, sprintChapterCode, sprintShuffled);
                }
              }}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                mode === 'sprint'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              <span>极速闪卡抽背</span>
            </button>
          </div>
        </div>

        {/* Collapsible High-Frequency Closed-Book Constants Reference */}
        <div className="mt-4 pt-3.5 border-t border-slate-100">
          <button
            type="button"
            aria-expanded={showConstants}
            onClick={() => setShowConstants((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-700 hover:text-sky-900 transition-colors cursor-pointer"
          >
            {showConstants ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            <span>{showConstants ? '收起考场高频手算常数速查表' : '展开考场高频手算常数速查表（log₂ / ln / h_b / 量子量级）'}</span>
          </button>

          {showConstants && (
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
              {FORMULA_QUICK_CONSTANTS.map((c) => (
                <div
                  key={c.expr}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 flex flex-col justify-between gap-1"
                >
                  <div className="flex items-baseline justify-between gap-1.5">
                    <span className="text-xs text-slate-800">
                      <MarkdownMath content={c.expr} inline />
                    </span>
                    <span className="font-mono text-xs font-bold text-sky-800 tabular-nums whitespace-nowrap">
                      {c.value}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500 truncate">{c.note}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* =====================================================================
          MODE 1: CROSS-CHAPTER DERIVATION CHAINS (跨章演化链串记)
          ===================================================================== */}
      {mode === 'chains' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Sticky Rail: 6 Cross-Chapter Chains */}
          <aside aria-label="演化链目录" className="lg:col-span-4 xl:col-span-3 space-y-2 lg:sticky lg:top-20">
            <div className="px-1 pb-1 flex items-center justify-between text-xs text-slate-500">
              <span className="font-semibold text-slate-700">6 条串记主线</span>
              <span className="tabular-nums">全覆盖 U01–U11</span>
            </div>

            {FORMULA_CHAINS.map((chain) => {
              const active = chain.id === activeChain.id;
              const cStat = chainStepStats[chain.id] ?? { mastered: 0, total: chain.steps.length };
              return (
                <button
                  key={chain.id}
                  type="button"
                  onClick={() => {
                    setActiveChainId(chain.id);
                    setRevealedChainSteps({});
                  }}
                  className={`w-full rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-sky-300 bg-sky-50/70'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-bold text-sky-700">
                      {chain.indexLabel}. {chain.chaptersCovered.join(' → ')}
                    </span>
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        cStat.mastered === cStat.total ? 'text-emerald-700 font-bold' : 'text-slate-500'
                      }`}
                    >
                      {cStat.mastered}/{cStat.total}
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-bold text-slate-950 leading-snug">
                    {chain.title}
                  </div>
                  <p className="mt-1 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {chain.subtitle}
                  </p>
                </button>
              );
            })}
          </aside>

          {/* Right Stage: Active Derivation Chain Timeline */}
          <div className="lg:col-span-8 xl:col-span-9 space-y-5">
            {/* Active Chain Banner */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <span className="font-mono font-bold text-sky-700">
                      演化链 {activeChain.indexLabel}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>覆盖 {activeChain.chaptersCovered.join(' → ')}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">共 {activeChain.steps.length} 步推导</span>
                  </div>
                  <h2 className="font-editorial text-xl font-bold text-slate-950">
                    {activeChain.title}
                  </h2>
                </div>

                {/* Chain Action Bar */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    aria-pressed={chainBlindMode}
                    onClick={handleToggleChainBlind}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      chainBlindMode
                        ? 'border-sky-300 bg-sky-50 text-sky-900'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {chainBlindMode ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    <span>{chainBlindMode ? '恢复显示公式' : '遮挡公式自测'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleLaunchChainSprint(activeChain.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap transition-colors cursor-pointer"
                  >
                    <Zap className="h-3.5 w-3.5 text-amber-700" />
                    <span>用本链开闪卡</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onAskAI(
                        buildFormulaChainAskAIPrompt({
                          chainTitle: activeChain.title,
                          chaptersCovered: activeChain.chaptersCovered,
                          stepTitles: activeChain.steps.map((s) => `${s.chapterCode} · ${s.title}`),
                        }),
                        `公式串记 · ${activeChain.shortTitle}`,
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 whitespace-nowrap transition-colors cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>让 AI 整链串讲</span>
                  </button>
                </div>
              </div>

              <div className="rounded-lg border border-sky-200 bg-sky-50/50 px-4 py-3 text-sm text-slate-800 leading-relaxed">
                <MarkdownMath content={`**一条主线看透本链：** ${activeChain.bigPicture}`} compact />
              </div>
            </div>

            {/* Vertical Derivation Steps */}
            <ol className="space-y-0">
              {activeChain.steps.map((step, idx) => {
                const level = getMasteryLevel(masteryMap, step.id);
                const isMasked = chainBlindMode && !revealedChainSteps[step.id];
                const isLast = idx === activeChain.steps.length - 1;

                return (
                  <li key={step.id} className="relative">
                    <article className="rounded-xl border border-slate-200 bg-white p-5 space-y-3.5">
                      {/* Step Kicker & Quick Actions */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                          <span className="font-mono font-bold text-sky-700 tabular-nums">
                            0{step.stepNo}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono font-semibold text-slate-700">{step.chapterCode}</span>
                          <span aria-hidden="true">·</span>
                          <span className={`font-medium ${MASTERY_META[level].textClass}`}>
                            {MASTERY_META[level].label}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-xs">
                          <button
                            type="button"
                            onClick={() => onJumpToUnit(step.chapterId, step.unitId)}
                            className="inline-flex items-center gap-1 text-slate-600 hover:text-sky-800 transition-colors cursor-pointer"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            <span>回本节精读</span>
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onAskAI(
                                buildFormulaAskAIPrompt({
                                  chapterCode: step.chapterCode,
                                  title: step.title,
                                  formula: step.formula,
                                  plainRead: step.memoryHook,
                                  condition: step.examTrap,
                                  bridgeToNext: step.bridgeToNext,
                                }),
                                `公式 · ${step.title}`,
                              )
                            }
                            className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:text-sky-900 transition-colors cursor-pointer"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>问 AI 讲透</span>
                          </button>
                        </div>
                      </div>

                      {/* Title */}
                      <h3 className="text-base font-bold text-slate-950">{step.title}</h3>

                      {/* Formula Stage (supports blind-recall click-to-reveal) */}
                      {isMasked ? (
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedChainSteps((prev) => ({ ...prev, [step.id]: true }))
                          }
                          className="w-full rounded-lg border border-dashed border-slate-300 bg-slate-50/80 hover:bg-sky-50/50 hover:border-sky-300 px-4 py-6 text-center transition-colors cursor-pointer"
                        >
                          <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700">
                            <Eye className="h-4 w-4 text-sky-700" />
                            <span>先在脑中默写这条公式，点击核对标准表达</span>
                          </div>
                          <p className="mt-1 text-xs text-slate-500">提示：{step.memoryHook}</p>
                        </button>
                      ) : (
                        <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-4 py-3 overflow-x-auto">
                          <MarkdownMath content={step.formula} />
                        </div>
                      )}

                      {/* Memory Hook & Exam Trap */}
                      <div className="space-y-1.5 text-[13.5px] leading-relaxed">
                        <div className="text-slate-700">
                          <span className="font-semibold text-slate-900">一句话记法：</span>
                          <MarkdownMath content={step.memoryHook} inline />
                        </div>
                        {step.examTrap && (
                          <div className="text-amber-900">
                            <span className="font-semibold text-amber-800">闭卷避坑：</span>
                            <MarkdownMath content={step.examTrap} inline />
                          </div>
                        )}
                      </div>

                      {/* Mastery Controls */}
                      <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100">
                        <span className="text-xs text-slate-500">标记记忆熟练度：</span>
                        <div className="flex items-center gap-1.5">
                          {(['unseen', 'shaky', 'mastered'] as FormulaMasteryLevel[]).map((lv) => {
                            const selected = level === lv;
                            return (
                              <button
                                key={lv}
                                type="button"
                                aria-pressed={selected}
                                onClick={() => handleSetMastery(step.id, lv)}
                                className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                                  selected
                                    ? MASTERY_META[lv].activeBtnClass
                                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                }`}
                              >
                                {MASTERY_META[lv].shortLabel}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </article>

                    {/* Derivation Bridge Connector to Next Formula */}
                    {!isLast && step.bridgeToNext && (
                      <div className="flex items-stretch gap-3 pl-5 sm:pl-7 py-2.5">
                        <div className="flex flex-col items-center shrink-0">
                          <div className="w-px flex-1 bg-slate-300" />
                          <ArrowDown className="h-4 w-4 text-sky-700 my-0.5 shrink-0" />
                          <div className="w-px flex-1 bg-slate-300" />
                        </div>
                        <div className="flex-1 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
                          <span className="font-semibold text-sky-800">怎么推到下一条：</span>
                          <MarkdownMath content={step.bridgeToNext} inline />
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODE 2: COMPLETE MASTER FORMULA VAULT (全课公式总库 U01–U11)
          ===================================================================== */}
      {mode === 'vault' && (
        <div className="space-y-5">
          {/* Filter & Blind-Recall Control Toolbar */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3.5">
            <div className="flex flex-col md:flex-row md:items-center gap-3">
              {/* Search Box */}
              <div className="relative flex-1 min-w-0">
                <label htmlFor="formula-vault-search" className="sr-only">
                  搜索全课公式
                </label>
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  id="formula-vault-search"
                  type="text"
                  value={vaultQuery}
                  onChange={(e) => setVaultQuery(e.target.value)}
                  placeholder="搜索公式名称、章号、关键词或符号（如 KL / Kraft / 卡尔曼 / Grover / 抽样）..."
                  className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-100"
                />
              </div>

              {/* Mastery Filter */}
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {(
                  [
                    { id: 'all', label: `全部 (${stats.total})` },
                    { id: 'unseen', label: `未记 (${stats.unseen})` },
                    { id: 'shaky', label: `模糊 (${stats.shaky})` },
                    { id: 'mastered', label: `已牢记 (${stats.mastered})` },
                  ] as const
                ).map((tab) => {
                  const active = vaultMasteryFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setVaultMasteryFilter(tab.id)}
                      className={`rounded-md border px-2.5 py-1.5 text-xs font-semibold tabular-nums whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Global Blind-Recall Toggle */}
              <button
                type="button"
                aria-pressed={vaultBlindMode}
                onClick={handleToggleVaultBlind}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                  vaultBlindMode
                    ? 'border-sky-300 bg-sky-50 text-sky-900'
                    : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                {vaultBlindMode ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                <span>{vaultBlindMode ? '退出遮挡背诵' : '一键遮挡全库公式'}</span>
              </button>
            </div>

            {/* Chapter Quick Filter Bar */}
            <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-slate-100">
              <button
                type="button"
                aria-pressed={vaultChapter === 'ALL'}
                onClick={() => setVaultChapter('ALL')}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  vaultChapter === 'ALL'
                    ? 'bg-sky-50 text-sky-900 border border-sky-300'
                    : 'text-slate-600 hover:bg-slate-100 border border-transparent'
                }`}
              >
                全部章节
              </button>
              {chapterCodeList.map((ch) => {
                const active = vaultChapter === ch.code;
                const chStat = stats.byChapter[ch.code];
                return (
                  <button
                    key={ch.code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setVaultChapter(ch.code)}
                    title={`${ch.code} ${ch.title}`}
                    className={`rounded-md px-2.5 py-1 font-mono text-xs font-semibold whitespace-nowrap tabular-nums transition-colors cursor-pointer ${
                      active
                        ? 'bg-sky-50 text-sky-900 border border-sky-300'
                        : 'text-slate-600 hover:bg-slate-100 border border-transparent'
                    }`}
                  >
                    {ch.code}
                    {chStat ? ` (${chStat.total})` : ''}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Empty State */}
          {groupedVault.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center space-y-2.5">
              <p className="text-sm font-semibold text-slate-800">没有找到符合当前筛选条件的公式</p>
              <p className="text-xs text-slate-500">试试清空搜索关键词或切回“全部章节 / 全部状态”。</p>
              <button
                type="button"
                onClick={() => {
                  setVaultQuery('');
                  setVaultChapter('ALL');
                  setVaultMasteryFilter('all');
                }}
                className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>重置筛选条件</span>
              </button>
            </div>
          ) : (
            <div className="space-y-7">
              {groupedVault.map((group) => {
                const chStat = stats.byChapter[group.chapterCode];
                return (
                  <section key={group.chapterCode} className="space-y-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 pb-1.5 border-b border-slate-200">
                      <div className="flex items-baseline gap-2.5 min-w-0">
                        <span className="font-mono text-sm font-bold text-sky-700 shrink-0">
                          {group.chapterCode}
                        </span>
                        <h2 className="text-base font-bold text-slate-950 truncate">
                          {group.chapterTitle}
                        </h2>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-slate-500 tabular-nums shrink-0">
                        <span>显示 {group.items.length} 条</span>
                        {chStat && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-700 font-semibold">
                              已牢记 {chStat.mastered}/{chStat.total}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                      {group.items.map((item) => {
                        const level = getMasteryLevel(masteryMap, item.id);
                        const isMasked = vaultBlindMode && !revealedVaultIds[item.id];
                        return (
                          <article
                            key={item.id}
                            data-formula-id={item.id}
                            className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col justify-between gap-3"
                          >
                            <div className="space-y-2.5">
                              {/* Unboxed metadata header */}
                              <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                                <span className="truncate">{item.unitTitle}</span>
                                <span className={`shrink-0 font-medium ${MASTERY_META[level].textClass}`}>
                                  {MASTERY_META[level].label}
                                </span>
                              </div>

                              <h3 className="text-[15px] font-bold text-slate-950 leading-snug">
                                <MarkdownMath content={item.title} inline />
                              </h3>

                              {/* Formula Box or Blind-Recall Curtain */}
                              {isMasked ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRevealedVaultIds((prev) => ({ ...prev, [item.id]: true }))
                                  }
                                  className="w-full rounded-lg border border-dashed border-slate-300 bg-slate-50/80 hover:bg-sky-50/50 hover:border-sky-300 px-3.5 py-4 text-center transition-colors cursor-pointer"
                                >
                                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                                    <Eye className="h-3.5 w-3.5 text-sky-700" />
                                    <span>点击显示公式核对</span>
                                  </span>
                                </button>
                              ) : (
                                <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 overflow-x-auto">
                                  <MarkdownMath content={item.formula} compact />
                                </div>
                              )}

                              <p className="text-xs sm:text-[13px] text-slate-600 leading-relaxed">
                                <MarkdownMath content={item.plainRead} inline />
                              </p>

                              {item.condition && item.condition !== item.plainRead && (
                                <p className="text-xs text-amber-800 leading-relaxed">
                                  <span className="font-semibold">边界/条件：</span>
                                  <MarkdownMath content={item.condition} inline />
                                </p>
                              )}
                            </div>

                            {/* Card Footer Controls */}
                            <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                {(['unseen', 'shaky', 'mastered'] as FormulaMasteryLevel[]).map((lv) => {
                                  const selected = level === lv;
                                  return (
                                    <button
                                      key={lv}
                                      type="button"
                                      aria-pressed={selected}
                                      onClick={() => handleSetMastery(item.id, lv)}
                                      className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                                        selected
                                          ? MASTERY_META[lv].activeBtnClass
                                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                      }`}
                                    >
                                      {MASTERY_META[lv].shortLabel}
                                    </button>
                                  );
                                })}
                              </div>

                              <div className="flex items-center gap-3 text-xs">
                                <button
                                  type="button"
                                  onClick={() => onJumpToUnit(item.chapterId, item.unitId)}
                                  className="text-slate-500 hover:text-sky-800 transition-colors cursor-pointer"
                                >
                                  回本节
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onAskAI(
                                      buildFormulaAskAIPrompt({
                                        chapterCode: item.chapterCode,
                                        title: item.title,
                                        formula: item.formula,
                                        plainRead: item.plainRead,
                                        condition: item.condition,
                                      }),
                                      `公式 · ${item.title}`,
                                    )
                                  }
                                  className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:text-sky-900 transition-colors cursor-pointer"
                                >
                                  <Sparkles className="h-3 w-3" />
                                  <span>问 AI</span>
                                </button>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          MODE 3: ACTIVE-RECALL FLASHCARD SPRINT (极速闪卡抽背)
          ===================================================================== */}
      {mode === 'sprint' && (
        <div className="space-y-5">
          {/* Scope & Shuffle Control Strip */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-600">抽背范围：</span>
              {(
                [
                  { id: 'all', label: '全课全部' },
                  { id: 'weak', label: '仅未牢记' },
                  { id: 'chain', label: '按演化链' },
                  { id: 'chapter', label: '按章节' },
                ] as const
              ).map((opt) => {
                const active = sprintScope === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setSprintScope(opt.id);
                      buildSprintDeckFromScope(opt.id, sprintChainId, sprintChapterCode, sprintShuffled);
                    }}
                    className={`rounded-md border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}

              {sprintScope === 'chain' && (
                <select
                  aria-label="选择抽背演化链"
                  value={sprintChainId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSprintChainId(nextId);
                    buildSprintDeckFromScope('chain', nextId, sprintChapterCode, sprintShuffled);
                  }}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                >
                  {FORMULA_CHAINS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.indexLabel}. {c.title}
                    </option>
                  ))}
                </select>
              )}

              {sprintScope === 'chapter' && (
                <select
                  aria-label="选择抽背章节"
                  value={sprintChapterCode}
                  onChange={(e) => {
                    const nextCode = e.target.value;
                    setSprintChapterCode(nextCode);
                    buildSprintDeckFromScope('chapter', sprintChainId, nextCode, sprintShuffled);
                  }}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                >
                  {chapterCodeList.map((ch) => (
                    <option key={ch.code} value={ch.code}>
                      {ch.code} · {ch.title}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-pressed={sprintShuffled}
                onClick={() => {
                  const next = !sprintShuffled;
                  setSprintShuffled(next);
                  buildSprintDeckFromScope(sprintScope, sprintChainId, sprintChapterCode, next);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  sprintShuffled
                    ? 'border-sky-300 bg-sky-50 text-sky-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>{sprintShuffled ? '已开启乱序' : '按顺序抽背'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  buildSprintDeckFromScope(sprintScope, sprintChainId, sprintChapterCode, sprintShuffled)
                }
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>重新开始</span>
              </button>
            </div>
          </div>

          {/* Sprint Stage */}
          <div className="mx-auto max-w-3xl">
            {sprintFinished ? (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center space-y-5">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 border border-emerald-200">
                  <CheckCircle2 className="h-6 w-6 text-emerald-700" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="font-editorial text-xl font-bold text-slate-950">本轮公式抽背完成</h2>
                  <p className="text-sm text-slate-600 tabular-nums">
                    共完成 {sprintDeck.length} 张 · 秒杀牢记{' '}
                    <span className="font-bold text-emerald-700">{sprintSummary.mastered}</span> · 模糊待巩固{' '}
                    <span className="font-bold text-amber-700">{sprintSummary.shaky}</span> · 需重记{' '}
                    <span className="font-bold text-rose-700">{sprintSummary.unseen}</span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  {sprintSummary.shaky + sprintSummary.unseen > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const weakIds = new Set(
                          Object.entries(sprintResults)
                            .filter(([, lv]) => lv !== 'mastered')
                            .map(([id]) => id),
                        );
                        buildSprintDeckFromScope(
                          sprintScope,
                          sprintChainId,
                          sprintChapterCode,
                          sprintShuffled,
                          weakIds,
                        );
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer"
                    >
                      <Zap className="h-3.5 w-3.5" />
                      <span>只重背本轮没记住的 ({sprintSummary.shaky + sprintSummary.unseen})</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      buildSprintDeckFromScope(sprintScope, sprintChainId, sprintChapterCode, sprintShuffled)
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>再来一整轮</span>
                  </button>
                </div>
              </div>
            ) : currentCard ? (
              <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
                {/* Progress Header */}
                <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3 text-xs text-slate-500">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono font-bold text-sky-700">{currentCard.chapterCode}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{currentCard.unitTitle}</span>
                  </div>
                  <span className="font-mono font-semibold text-slate-700 tabular-nums shrink-0">
                    第 {sprintIdx + 1} / {sprintDeck.length} 张
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="h-1 w-full bg-slate-100">
                  <div
                    className="h-full bg-sky-600 transition-all duration-200"
                    style={{ width: `${Math.round(((sprintIdx + 1) / sprintDeck.length) * 100)}%` }}
                  />
                </div>

                {/* Flashcard Body */}
                <div className="p-6 sm:p-8 space-y-6">
                  <div className="space-y-3">
                    <div className="text-xs font-semibold text-slate-500">
                      先不看答案，在草稿纸或脑中默写下面这条公式：
                    </div>
                    <h2 className="font-editorial text-xl sm:text-2xl font-bold text-slate-950 leading-snug">
                      <MarkdownMath content={currentCard.title} inline />
                    </h2>
                    <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm text-slate-700 leading-relaxed">
                      <span className="font-semibold text-slate-900">物理直觉提示：</span>
                      <MarkdownMath content={currentCard.clue} inline />
                    </div>
                  </div>

                  {!sprintRevealed ? (
                    <div className="pt-2 flex flex-col items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setSprintRevealed(true)}
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-6 py-3 text-sm font-semibold text-white hover:bg-sky-800 transition-colors cursor-pointer"
                      >
                        <Eye className="h-4 w-4" />
                        <span>显示标准公式与核对要点</span>
                      </button>
                      <span className="text-[11px] text-slate-400">快捷键：按 Space 翻面</span>
                    </div>
                  ) : (
                    <div className="space-y-5 pt-1">
                      <div className="rounded-xl border border-sky-200 bg-sky-50/40 px-5 py-4 overflow-x-auto">
                        <MarkdownMath content={currentCard.formula} />
                      </div>

                      {currentCard.condition && currentCard.condition !== currentCard.clue && (
                        <div className="rounded-lg border border-amber-200 bg-amber-50/50 px-4 py-2.5 text-xs sm:text-[13px] text-amber-950 leading-relaxed">
                          <span className="font-semibold">适用条件 / 闭卷避坑：</span>
                          <MarkdownMath content={currentCard.condition} inline />
                        </div>
                      )}

                      {currentCard.bridgeNote && (
                        <div className="rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
                          <span className="font-semibold text-sky-800">串记下一条桥梁：</span>
                          <MarkdownMath content={currentCard.bridgeNote} inline />
                        </div>
                      )}

                      {/* Rating Buttons */}
                      <div className="pt-2 border-t border-slate-100 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs text-slate-500">
                            你刚才默写对了吗？（快捷键 1 / 2 / 3）
                          </span>
                          <div className="flex items-center gap-3 text-xs">
                            <button
                              type="button"
                              onClick={() => onJumpToUnit(currentCard.chapterId, currentCard.unitId)}
                              className="text-slate-600 hover:text-sky-800 cursor-pointer"
                            >
                              回本节精读
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onAskAI(
                                  buildFormulaAskAIPrompt({
                                    chapterCode: currentCard.chapterCode,
                                    title: currentCard.title,
                                    formula: currentCard.formula,
                                    plainRead: currentCard.clue,
                                    condition: currentCard.condition,
                                    bridgeToNext: currentCard.bridgeNote,
                                  }),
                                  `闪卡 · ${currentCard.title}`,
                                )
                              }
                              className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:text-sky-900 cursor-pointer"
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              <span>问 AI 帮我记</span>
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <button
                            type="button"
                            onClick={() => handleRateSprintCard('unseen')}
                            className="flex items-center justify-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50/70 px-4 py-2.5 text-xs font-bold text-rose-900 hover:bg-rose-100 transition-colors cursor-pointer"
                          >
                            <HelpCircle className="h-3.5 w-3.5" />
                            <span>1 · 没写出来</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRateSprintCard('shaky')}
                            className="flex items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50/70 px-4 py-2.5 text-xs font-bold text-amber-900 hover:bg-amber-100 transition-colors cursor-pointer"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>2 · 有点模糊</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRateSprintCard('mastered')}
                            className="flex items-center justify-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50/70 px-4 py-2.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100 transition-colors cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>3 · 秒杀牢记</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};
