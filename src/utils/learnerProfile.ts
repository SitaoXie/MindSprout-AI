import type { Chapter, LearningState } from '../types/learning';
import type { FormulaMasteryMap } from '../types/formula';
import type { ExamPaperRecord } from '../types/exam';
import type { TeacherBankProgressMap } from '../types/teacherBank';
import type { AgentLearnerProfile } from '../types/agent';
import { buildMasterFormulaCatalog, computeFormulaStats } from './formulaVault';
import { computeChapterMastery, getDueReviewCards } from './srs';
import { computeTeacherBankStats, TEACHER_QUESTIONS } from './teacherBank';

export const LEARNER_PROFILE_STORAGE_KEY = 'infosci_agent_learner_profile_v1';

export interface LearnerProfilePatch {
  progressSummary?: string;
  knownPoints?: string[];
  weakPoints?: string[];
  unlearnedPoints?: string[];
  studyRecommendations?: string[];
  removeKnownPoints?: string[];
  removeWeakPoints?: string[];
  removeUnlearnedPoints?: string[];
}

export interface LearnerProfileEvalContext {
  chapters: Chapter[];
  learningState: LearningState;
  formulaMastery: FormulaMasteryMap;
  examRecords: Record<string, ExamPaperRecord>;
  teacherBankProgress?: TeacherBankProgressMap;
  nowMs?: number;
}

function dedupeStrings(items: string[], maxItems = 12): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of items) {
    const cleaned = String(raw ?? '').trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= maxItems) break;
  }
  return out;
}

function filterOutMatches(list: string[], removals?: string[]): string[] {
  if (!removals || removals.length === 0) return list;
  const needles = removals
    .map((r) => String(r ?? '').trim().toLowerCase())
    .filter(Boolean);
  if (needles.length === 0) return list;
  return list.filter((item) => {
    const lower = item.toLowerCase();
    return !needles.some((needle) => lower === needle || lower.includes(needle));
  });
}

/**
 * Merge or replace a persistent cross-session learner profile cleanly.
 * Automatically deduplicates items and reconciles transitions (e.g. points newly added to
 * `knownPoints` are removed from `unlearnedPoints` when matching).
 */
export function mergeLearnerProfile(
  existing: AgentLearnerProfile | null,
  patch: LearnerProfilePatch,
  options: {
    mode?: 'merge' | 'replace';
    source: AgentLearnerProfile['source'];
    now?: number;
  },
): AgentLearnerProfile {
  const mode = options.mode ?? 'merge';
  const now = options.now ?? Date.now();

  const baseKnown = mode === 'replace' ? [] : existing?.knownPoints ?? [];
  const baseWeak = mode === 'replace' ? [] : existing?.weakPoints ?? [];
  const baseUnlearned = mode === 'replace' ? [] : existing?.unlearnedPoints ?? [];
  const baseRecs = mode === 'replace' ? [] : existing?.studyRecommendations ?? [];

  const nextKnownRaw = dedupeStrings(
    [
      ...filterOutMatches(baseKnown, patch.removeKnownPoints),
      ...(patch.knownPoints ?? []),
    ],
    12,
  );

  // If a topic is explicitly marked as newly known, also clear exact/substring duplicates from unlearnedPoints & weakPoints
  const autoClearUnlearned = [
    ...(patch.removeUnlearnedPoints ?? []),
    ...(patch.knownPoints ?? []),
  ];
  const nextUnlearned = dedupeStrings(
    filterOutMatches(
      [...baseUnlearned, ...(patch.unlearnedPoints ?? [])],
      autoClearUnlearned,
    ),
    12,
  );

  const autoClearWeak = [
    ...(patch.removeWeakPoints ?? []),
    ...(patch.knownPoints ?? []),
  ];
  const nextWeak = dedupeStrings(
    filterOutMatches([...baseWeak, ...(patch.weakPoints ?? [])], autoClearWeak),
    12,
  );

  const nextRecs = dedupeStrings(
    patch.studyRecommendations && patch.studyRecommendations.length > 0
      ? mode === 'replace'
        ? patch.studyRecommendations
        : [...patch.studyRecommendations, ...baseRecs]
      : baseRecs,
    6,
  );

  const progressSummary =
    patch.progressSummary?.trim() ||
    existing?.progressSummary ||
    '尚未完成系统学情评估，建议先进行一次全局诊断。';

  return {
    progressSummary,
    knownPoints: nextKnownRaw,
    weakPoints: nextWeak,
    unlearnedPoints: nextUnlearned,
    studyRecommendations: nextRecs,
    updatedAt: now,
    version: (existing?.version ?? 0) + 1,
    source: options.source,
  };
}

/**
 * Deterministically evaluates the learner's real global app progress (chapters, units,
 * mistakes, formulas, exams, and 1,044 teacher bank) into a structured long-term profile.
 */
export function buildDeterministicLearnerProfile(
  ctx: LearnerProfileEvalContext,
  existing: AgentLearnerProfile | null = null,
  now = ctx.nowMs ?? Date.now(),
): AgentLearnerProfile {
  const sortedChapters = [...ctx.chapters].sort((a, b) => a.order - b.order);
  const totalUnits = sortedChapters.reduce((sum, ch) => sum + ch.units.length, 0);
  const completedSet = new Set(ctx.learningState.completedUnitIds);
  const completedUnits = sortedChapters.reduce(
    (sum, ch) => sum + ch.units.filter((u) => completedSet.has(u.id)).length,
    0,
  );
  const unitPct = totalUnits > 0 ? Math.round((completedUnits / totalUnits) * 100) : 0;

  const formulas = buildMasterFormulaCatalog(sortedChapters);
  const formulaStats = computeFormulaStats(formulas, ctx.formulaMastery);
  const teacherStats = computeTeacherBankStats(
    TEACHER_QUESTIONS,
    ctx.teacherBankProgress ?? {},
  );
  const activeMistakes = Object.values(ctx.learningState.mistakes)
    .filter((m) => m.status === 'active')
    .sort((a, b) => b.wrongCount - a.wrongCount || b.lastPracticedAt - a.lastPracticedAt);
  const masteredMistakes = Object.values(ctx.learningState.mistakes).filter(
    (m) => m.status === 'mastered',
  );
  const dueCards = getDueReviewCards(ctx.learningState.reviewCards, now);

  const knownPoints: string[] = [...(existing?.knownPoints ?? [])];
  const weakPoints: string[] = [...(existing?.weakPoints ?? [])];
  const unlearnedPoints: string[] = [];
  const studyRecommendations: string[] = [];

  // 1. Chapter-level known vs unlearned assessment
  for (const ch of sortedChapters) {
    const doneUnits = ch.units.filter((u) => completedSet.has(u.id));
    const masteryPct = Math.round(computeChapterMastery(ch, ctx.learningState) * 100);
    if (doneUnits.length === ch.units.length && ch.units.length > 0) {
      knownPoints.push(`${ch.code} ${ch.title}（全章 ${doneUnits.length}/${ch.units.length} 单元已完成，掌握度 ${masteryPct}%）`);
    } else if (doneUnits.length > 0) {
      knownPoints.push(
        `${ch.code} 已学：${doneUnits.map((u) => u.title).slice(0, 2).join('、')}`,
      );
      const pending = ch.units.filter((u) => !completedSet.has(u.id));
      unlearnedPoints.push(
        `${ch.code} 未学单元（${pending.length}/${ch.units.length}）：${pending
          .slice(0, 2)
          .map((u) => u.title)
          .join('、')}`,
      );
    } else {
      unlearnedPoints.push(`${ch.code} ${ch.title}（尚未开始学习，共 ${ch.units.length} 节）`);
    }
  }

  // 2. Mastered formulas & resolved mistakes -> knownPoints
  if (formulaStats.mastered > 0) {
    knownPoints.push(`公式串记已牢记 ${formulaStats.mastered}/${formulaStats.total} 条（${formulaStats.masteredPct}%）`);
  }
  if (masteredMistakes.length > 0) {
    knownPoints.push(`已彻底攻克历史错题 ${masteredMistakes.length} 道`);
  }
  if (teacherStats.mastered > 0) {
    knownPoints.push(`老师 1044 精校题库已掌握 ${teacherStats.mastered} 题`);
  }

  // 3. Active mistakes, shaky formulas, review-marked teacher questions -> weakPoints
  const chapterById = new Map(sortedChapters.map((c) => [c.id, c]));
  for (const m of activeMistakes.slice(0, 4)) {
    const ch = chapterById.get(m.chapterId);
    const ex = ch?.exercises.find((e) => e.id === m.exerciseId);
    weakPoints.push(
      `[${ch?.code ?? m.chapterId}] 错题待攻克：${ex?.title ?? m.exerciseId}（错 ${m.wrongCount} 次）`,
    );
  }
  if (formulaStats.shaky > 0) {
    weakPoints.push(`有 ${formulaStats.shaky} 条核心公式标记为「待巩固」，需默写与代入演练`);
  }
  if (teacherStats.review > 0) {
    weakPoints.push(`老师 1044 题库中有 ${teacherStats.review} 题标记为「待巩固」`);
  }

  const lowScoreExams = Object.values(ctx.examRecords)
    .filter((rec) => rec.bestPct < 80)
    .sort((a, b) => a.bestPct - b.bestPct);
  for (const rec of lowScoreExams.slice(0, 2)) {
    weakPoints.push(`半开卷刷卷 ${rec.paperId} 最高分仅 ${rec.bestPct}%，需专项复盘`);
  }

  // 4. Actionable recommendations
  if (activeMistakes.length > 0) {
    studyRecommendations.push(`优先清零 ${activeMistakes.length} 道活跃错题，防止闭卷重复踩坑。`);
  }
  if (dueCards.length > 0) {
    studyRecommendations.push(`先完成 ${dueCards.length} 张到期遗忘曲线复习卡，巩固长时记忆。`);
  }
  const firstUnlearnedCh = sortedChapters.find((ch) =>
    ch.units.some((u) => !completedSet.has(u.id)),
  );
  if (firstUnlearnedCh) {
    studyRecommendations.push(
      `按主线推进 ${firstUnlearnedCh.code}（${firstUnlearnedCh.title}），学完后立刻用老师题库原题实战验证。`,
    );
  }
  if (formulaStats.masteredPct < 60) {
    studyRecommendations.push(`利用「公式串记」把核心公式牢记率从 ${formulaStats.masteredPct}% 提升到 60%+。`);
  }

  const stageLabel =
    unitPct >= 80
      ? '冲刺查漏阶段'
      : unitPct >= 40
        ? '主线推进与巩固阶段'
        : completedUnits > 0
          ? '起步夯实阶段'
          : '零基础开篇诊断阶段';

  const progressSummary = `当前处于【${stageLabel}】：微单元完成 ${completedUnits}/${totalUnits}（${unitPct}%），公式牢记 ${formulaStats.mastered}/${formulaStats.total}（${formulaStats.masteredPct}%），老师精校题库掌握 ${teacherStats.mastered}/${teacherStats.total}，活跃错题 ${activeMistakes.length} 道，到期复习卡 ${dueCards.length} 张。`;

  return {
    progressSummary,
    knownPoints: dedupeStrings(knownPoints, 10),
    weakPoints: dedupeStrings(
      weakPoints.length > 0
        ? weakPoints
        : ['暂未暴露显性错题记录，建议通过老师题库或概念辨析题主动探测薄弱边界。'],
      10,
    ),
    unlearnedPoints: dedupeStrings(unlearnedPoints, 10),
    studyRecommendations: dedupeStrings(studyRecommendations, 5),
    updatedAt: now,
    version: (existing?.version ?? 0) + 1,
    source: 'local',
  };
}

/**
 * Serializes the cross-session learner profile into a high-signal system prompt block
 * injected into every AI Tutor Agent conversation.
 */
export function serializeLearnerProfileForPrompt(profile: AgentLearnerProfile): string {
  const lines: string[] = [
    `【跨会话学生长期学情画像 · v${profile.version}】`,
    `- 学习进度评估：${profile.progressSummary}`,
  ];
  if (profile.knownPoints.length > 0) {
    lines.push(`- 已知/已掌握内容：${profile.knownPoints.join('；')}`);
  }
  if (profile.weakPoints.length > 0) {
    lines.push(`- 薄弱点与易错坑：${profile.weakPoints.join('；')}`);
  }
  if (profile.unlearnedPoints.length > 0) {
    lines.push(`- 尚未学习/盲区内容：${profile.unlearnedPoints.join('；')}`);
  }
  if (profile.studyRecommendations.length > 0) {
    lines.push(`- 下一阶段教学建议：${profile.studyRecommendations.join('；')}`);
  }
  return lines.join('\n');
}

export function loadLearnerProfile(): AgentLearnerProfile | null {
  try {
    const raw = localStorage.getItem(LEARNER_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      progressSummary: String(parsed.progressSummary ?? '').trim(),
      knownPoints: Array.isArray(parsed.knownPoints)
        ? parsed.knownPoints.map((x: unknown) => String(x ?? '').trim()).filter(Boolean)
        : [],
      weakPoints: Array.isArray(parsed.weakPoints)
        ? parsed.weakPoints.map((x: unknown) => String(x ?? '').trim()).filter(Boolean)
        : [],
      unlearnedPoints: Array.isArray(parsed.unlearnedPoints)
        ? parsed.unlearnedPoints.map((x: unknown) => String(x ?? '').trim()).filter(Boolean)
        : [],
      studyRecommendations: Array.isArray(parsed.studyRecommendations)
        ? parsed.studyRecommendations.map((x: unknown) => String(x ?? '').trim()).filter(Boolean)
        : [],
      updatedAt: Number(parsed.updatedAt) || Date.now(),
      version: Number(parsed.version) || 1,
      source:
        parsed.source === 'agent' || parsed.source === 'manual' ? parsed.source : 'local',
    };
  } catch {
    return null;
  }
}

export function saveLearnerProfile(profile: AgentLearnerProfile | null): void {
  try {
    if (!profile) {
      localStorage.removeItem(LEARNER_PROFILE_STORAGE_KEY);
      return;
    }
    localStorage.setItem(LEARNER_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}
