import type {
  BoundaryRecommendation,
  Chapter,
  DueReminderSummary,
  Exercise,
  LearningState,
  MistakeRecord,
  ReviewCard,
  ReviewQuality,
} from '../types/learning';

export const DAY_MS = 24 * 60 * 60 * 1000;

export function createReviewCard(params: {
  id: string;
  kind: 'unit' | 'mistake';
  chapterId: string;
  targetId: string;
  title: string;
  prompt: string;
  answerSummary: string;
  now?: number;
  initialIntervalDays?: number;
}): ReviewCard {
  const now = params.now ?? Date.now();
  const initialInterval = params.initialIntervalDays ?? 0;
  return {
    id: params.id,
    kind: params.kind,
    chapterId: params.chapterId,
    targetId: params.targetId,
    title: params.title,
    prompt: params.prompt,
    answerSummary: params.answerSummary,
    easeFactor: 2.5,
    intervalDays: initialInterval,
    repetitions: 0,
    lapses: 0,
    lastReviewedAt: now,
    nextReviewAt: now + initialInterval * DAY_MS,
  };
}

/**
 * SM-2 spaced repetition scheduler tuned for high-efficiency exam mastery.
 * quality: 0 = Again, 1 = Hard, 2 = Good, 3 = Easy.
 */
export function scheduleReview(
  card: ReviewCard,
  quality: ReviewQuality,
  now: number = Date.now(),
): ReviewCard {
  let { easeFactor, intervalDays, repetitions, lapses } = card;

  if (quality === 0) {
    repetitions = 0;
    lapses += 1;
    easeFactor = Math.max(1.3, Number((easeFactor - 0.2).toFixed(2)));
    intervalDays = 0.25; // 6 hours rescue interval
  } else {
    const qMap: Record<1 | 2 | 3, number> = { 1: 3, 2: 4, 3: 5 };
    const q = qMap[quality];
    easeFactor = Math.max(
      1.3,
      Number((easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))).toFixed(2)),
    );

    if (repetitions === 0) {
      intervalDays = quality === 1 ? 0.5 : quality === 2 ? 1 : 3;
    } else if (repetitions === 1) {
      intervalDays = quality === 1 ? 2 : quality === 2 ? 4 : 6;
    } else {
      const mult = quality === 1 ? 1.2 : quality === 2 ? easeFactor : easeFactor * 1.3;
      intervalDays = Math.max(1, Number((intervalDays * mult).toFixed(1)));
    }
    repetitions += 1;
  }

  return {
    ...card,
    easeFactor,
    intervalDays,
    repetitions,
    lapses,
    lastReviewedAt: now,
    nextReviewAt: now + Math.round(intervalDays * DAY_MS),
  };
}

/**
 * Ebbinghaus exponential retention estimate R(t) = exp(-t / S).
 */
export function estimateRetention(card: ReviewCard, now: number = Date.now()): number {
  const elapsedDays = Math.max(0, (now - card.lastReviewedAt) / DAY_MS);
  if (elapsedDays === 0) return 1;
  const stability = Math.max(0.5, card.intervalDays / 0.33);
  return Math.max(0, Math.min(1, Math.exp(-elapsedDays / stability)));
}

export function getDueReviewCards(
  cards: Record<string, ReviewCard>,
  now: number = Date.now(),
): ReviewCard[] {
  return Object.values(cards)
    .filter((c) => c.nextReviewAt <= now)
    .sort((a, b) => {
      // Prioritize mistakes first, then earliest due timestamp
      if (a.kind !== b.kind) return a.kind === 'mistake' ? -1 : 1;
      return a.nextReviewAt - b.nextReviewAt;
    });
}

export function formatIntervalLabel(intervalDays: number): string {
  if (intervalDays < 1) {
    const hours = Math.max(1, Math.round(intervalDays * 24));
    return `${hours} 小时后`;
  }
  return `${Number(intervalDays.toFixed(1))} 天后`;
}

export function formatCountdownLabel(targetMs: number, now: number = Date.now()): string {
  const diffMs = targetMs - now;
  if (diffMs <= 0) return '已到期';
  const totalMinutes = Math.ceil(diffMs / (60 * 1000));
  if (totalMinutes < 60) return `${totalMinutes} 分钟后`;
  const hours = Math.floor(totalMinutes / 60);
  if (hours < 24) {
    const remMin = totalMinutes % 60;
    return remMin > 0 ? `${hours} 小时 ${remMin} 分后` : `${hours} 小时后`;
  }
  const days = (diffMs / DAY_MS).toFixed(1);
  return `${days} 天后`;
}

export function buildForgettingCurvePoints(
  stabilityDays: number,
  horizonDays: number = 14,
  steps: number = 28,
): { day: number; retention: number }[] {
  const safeS = Math.max(0.4, stabilityDays);
  const pts: { day: number; retention: number }[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const day = (horizonDays * i) / steps;
    pts.push({
      day,
      retention: Math.exp(-day / safeS),
    });
  }
  return pts;
}

export function computeChapterMastery(chapter: Chapter, state: LearningState): number {
  const totalUnits = chapter.units.length;
  const totalExercises = chapter.exercises.length;
  if (totalUnits === 0 && totalExercises === 0) return 0;

  const doneUnits = chapter.units.filter((u) => state.completedUnitIds.includes(u.id)).length;
  const passedExercises = chapter.exercises.filter((ex) => state.attempts[ex.id]?.passed).length;

  const unitScore = totalUnits > 0 ? doneUnits / totalUnits : 1;
  const exScore = totalExercises > 0 ? passedExercises / totalExercises : 1;
  return Number((unitScore * 0.45 + exScore * 0.55).toFixed(2));
}

export function getCognitiveBoundaryRecommendations(
  chapters: Chapter[],
  state: LearningState,
  now: number = Date.now(),
  limit: number = 4,
): BoundaryRecommendation[] {
  const recs: BoundaryRecommendation[] = [];
  const seenUnits = new Set<string>();

  const chapterMap = new Map<string, Chapter>();
  for (const ch of chapters) chapterMap.set(ch.id, ch);

  // 1. Urgent active mistakes take top priority
  const activeMistakes = Object.values(state.mistakes)
    .filter((m) => m.status === 'active')
    .sort((a, b) => b.wrongCount - a.wrongCount || a.lastPracticedAt - b.lastPracticedAt);

  for (const m of activeMistakes) {
    const ch = chapterMap.get(m.chapterId);
    const unit = ch?.units.find((u) => u.id === m.unitId) ?? ch?.units[0];
    if (!ch || !unit || seenUnits.has(unit.id)) continue;
    seenUnits.add(unit.id);
    recs.push({
      chapterId: ch.id,
      chapterCode: ch.code,
      unitId: unit.id,
      title: unit.title,
      category: 'mistake-urgent',
      reason: `存在 ${m.wrongCount} 次错题记录 · 建议立即回炉攻克认知盲区`,
      priority: 100 + m.wrongCount * 10,
    });
  }

  // 2. Due review cards
  const dueCards = getDueReviewCards(state.reviewCards, now);
  for (const card of dueCards) {
    const ch = chapterMap.get(card.chapterId);
    const unit =
      card.kind === 'unit'
        ? ch?.units.find((u) => u.id === card.targetId)
        : ch?.units[0];
    if (!ch || !unit || seenUnits.has(unit.id)) continue;
    seenUnits.add(unit.id);
    recs.push({
      chapterId: ch.id,
      chapterCode: ch.code,
      unitId: unit.id,
      title: unit.title,
      category: 'review-due',
      reason: `记忆保持率已降至 ${Math.round(estimateRetention(card, now) * 100)}% · 已到复习临界点`,
      priority: 80,
    });
  }

  // 3. Frontier uncompleted units whose prerequisites are satisfied
  for (const ch of chapters) {
    const prereqsMet = ch.prerequisites.every((pid) => {
      const preCh = chapterMap.get(pid);
      if (!preCh) return true;
      return computeChapterMastery(preCh, state) >= 0.4;
    });

    for (const unit of ch.units) {
      if (state.completedUnitIds.includes(unit.id) || seenUnits.has(unit.id)) continue;
      seenUnits.add(unit.id);
      recs.push({
        chapterId: ch.id,
        chapterCode: ch.code,
        unitId: unit.id,
        title: unit.title,
        category: 'frontier-next',
        reason: prereqsMet
          ? `前置已就绪 · 难度 L${unit.difficulty} · 预计 ${unit.estimatedMinutes} 分钟攻克`
          : `进阶挑战 · 难度 L${unit.difficulty} · 建议先速览前置核心定理`,
        priority: prereqsMet ? 50 - ch.order : 20 - ch.order,
      });
      if (recs.length >= limit + 4) break;
    }
  }

  return recs.sort((a, b) => b.priority - a.priority).slice(0, limit);
}

/**
 * Pure summary for global review due reminders (in-app banner + optional browser Notification).
 */
export function buildDueReminderSummary(
  cards: Record<string, ReviewCard>,
  mistakes: Record<string, MistakeRecord>,
  now: number = Date.now(),
): DueReminderSummary {
  const all = Object.values(cards);
  const due = getDueReviewCards(cards, now);
  const dueMistakeCount = due.filter((c) => c.kind === 'mistake').length;
  const dueUnitCount = due.filter((c) => c.kind === 'unit').length;

  const upcoming = all
    .filter((c) => c.nextReviewAt > now)
    .sort((a, b) => a.nextReviewAt - b.nextReviewAt);

  const activeMistakeCount = Object.values(mistakes).filter((m) => m.status === 'active').length;

  return {
    dueTotal: due.length,
    dueMistakeCount: Math.max(dueMistakeCount, due.length > 0 && activeMistakeCount > 0 ? dueMistakeCount : 0),
    dueUnitCount,
    nextDueAt: upcoming[0]?.nextReviewAt ?? null,
    urgentCardTitle: due[0]?.title ?? null,
  };
}

export interface AttachedReviewExercise {
  exercise: Exercise;
  chapterCode: string;
  source: 'exact-mistake' | 'unit-mistake' | 'unit-practice';
}

/**
 * Resolve linked interactive exercise(s) carried by a review card so review is always paired with active practice.
 * - For mistake cards: attaches the exact missed exercise.
 * - For unit concept cards: prioritizes an active mistake from that unit/chapter, otherwise attaches up to 2 relevant mini-exercises from that unit/chapter.
 */
export function findAttachedExercisesForReviewCard(
  card: ReviewCard,
  chapters: Chapter[],
  state: LearningState,
  maxItems: number = 2,
): AttachedReviewExercise[] {
  const chapter = chapters.find((c) => c.id === card.chapterId);
  if (!chapter) return [];

  if (card.kind === 'mistake') {
    const exact = chapter.exercises.find((ex) => ex.id === card.targetId);
    if (exact) {
      return [{ exercise: exact, chapterCode: chapter.code, source: 'exact-mistake' }];
    }
  }

  // Unit card: find exercises matching this unit first, fallback to chapter exercises
  const unitExercises = chapter.exercises.filter((ex) => ex.unitId === card.targetId);
  const pool = unitExercises.length > 0 ? unitExercises : chapter.exercises;

  const ranked = [...pool].sort((a, b) => {
    const aMistake = state.mistakes[a.id]?.status === 'active' ? 1 : 0;
    const bMistake = state.mistakes[b.id]?.status === 'active' ? 1 : 0;
    if (aMistake !== bMistake) return bMistake - aMistake;

    const aUnpassed = state.attempts[a.id]?.passed ? 0 : 1;
    const bUnpassed = state.attempts[b.id]?.passed ? 0 : 1;
    if (aUnpassed !== bUnpassed) return bUnpassed - aUnpassed;

    // Prefer faster objective/choice mini-checks first in review flow
    const aQuick = a.type === 'choice' || a.type === 'multi' ? 1 : 0;
    const bQuick = b.type === 'choice' || b.type === 'multi' ? 1 : 0;
    return bQuick - aQuick;
  });

  return ranked.slice(0, maxItems).map((exercise) => ({
    exercise,
    chapterCode: chapter.code,
    source: state.mistakes[exercise.id]?.status === 'active' ? 'unit-mistake' : 'unit-practice',
  }));
}
