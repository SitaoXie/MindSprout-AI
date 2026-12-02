import type {
  AIGradeResult,
  Chapter,
  Exercise,
  ExerciseAttempt,
  LearningState,
  MistakeRecord,
} from '../types/learning';
import { createReviewCard } from './srs';

export const PASS_SCORE_THRESHOLD = 75;
export const MISTAKE_GRADUATION_STREAK = 2;

/**
 * Deterministic grader for objective exercises (choice / multi).
 */
export function gradeObjectiveExercise(
  exercise: Exercise,
  selectedIds: string[],
): { score: number; passed: boolean; feedback: string } {
  const expected = [...(exercise.correctOptionIds ?? [])].sort();
  const actual = [...new Set(selectedIds)].sort();

  if (expected.length === 0) {
    return { score: 0, passed: false, feedback: '该题未配置标准选项。' };
  }

  const isExact =
    expected.length === actual.length && expected.every((id, idx) => id === actual[idx]);

  if (isExact) {
    return {
      score: 100,
      passed: true,
      feedback: '回答完全正确！建议核对下方解析确认推理路径无盲区。',
    };
  }

  if (exercise.type === 'multi') {
    const correctHits = actual.filter((id) => expected.includes(id)).length;
    const wrongHits = actual.filter((id) => !expected.includes(id)).length;
    if (wrongHits === 0 && correctHits > 0) {
      const partialScore = Math.round((correctHits / expected.length) * 60);
      return {
        score: partialScore,
        passed: false,
        feedback: `漏选了部分正确项（已选对 ${correctHits}/${expected.length} 项），已自动收入错题本。`,
      };
    }
  }

  return {
    score: 0,
    passed: false,
    feedback: '答案有误，已自动收入错题本并安排遗忘曲线追踪。',
  };
}

/**
 * Pure state transition when any exercise (objective or AI-graded subjective) is submitted.
 * - Updates attempts
 * - Automatically collects mistakes when score < PASS_SCORE_THRESHOLD
 * - Tracks consecutive correct streaks during targeted training and graduates mistakes after 2 wins
 * - Ensures a mistake review card exists in SM-2 queue
 */
export function recordExerciseOutcome(
  state: LearningState,
  exercise: Exercise,
  params: {
    userAnswer: string;
    score: number;
    aiFeedback?: AIGradeResult;
    now?: number;
  },
): LearningState {
  const now = params.now ?? Date.now();
  const passed = params.score >= PASS_SCORE_THRESHOLD;

  const attempt: ExerciseAttempt = {
    exerciseId: exercise.id,
    score: params.score,
    passed,
    userAnswer: params.userAnswer,
    aiFeedback: params.aiFeedback,
    attemptedAt: now,
  };

  const nextAttempts = {
    ...state.attempts,
    [exercise.id]: attempt,
  };

  const nextMistakes = { ...state.mistakes };
  const nextReviewCards = { ...state.reviewCards };
  const existingMistake = nextMistakes[exercise.id];
  const mistakeCardId = `mistake:${exercise.id}`;

  if (!passed) {
    const updatedMistake: MistakeRecord = existingMistake
      ? {
          ...existingMistake,
          wrongCount: existingMistake.wrongCount + 1,
          consecutiveCorrect: 0,
          status: 'active',
          lastUserAnswer: params.userAnswer,
          lastScore: params.score,
          aiDiagnosis: params.aiFeedback?.masteryGap ?? existingMistake.aiDiagnosis,
          lastPracticedAt: now,
        }
      : {
          exerciseId: exercise.id,
          chapterId: exercise.chapterId,
          unitId: exercise.unitId,
          wrongCount: 1,
          consecutiveCorrect: 0,
          status: 'active',
          lastUserAnswer: params.userAnswer,
          lastScore: params.score,
          aiDiagnosis: params.aiFeedback?.masteryGap,
          tags: exercise.tags,
          firstMistakeAt: now,
          lastPracticedAt: now,
        };

    nextMistakes[exercise.id] = updatedMistake;

    // Schedule rapid rescue review card in SM-2 (including A/B/C/D options for objective items)
    const reviewPrompt =
      exercise.options && exercise.options.length > 0
        ? `${exercise.prompt}\n\n${exercise.options
            .map((opt) => `- **${opt.id}.** ${opt.text}`)
            .join('\n')}`
        : exercise.prompt;

    nextReviewCards[mistakeCardId] = createReviewCard({
      id: mistakeCardId,
      kind: 'mistake',
      chapterId: exercise.chapterId,
      targetId: exercise.id,
      title: `错题回炉 · ${exercise.title}`,
      prompt: reviewPrompt,
      answerSummary: exercise.referenceAnswer,
      now,
      initialIntervalDays: 0.25,
    });
  } else if (existingMistake) {
    const nextStreak = existingMistake.consecutiveCorrect + 1;
    const isGraduated = nextStreak >= MISTAKE_GRADUATION_STREAK;
    nextMistakes[exercise.id] = {
      ...existingMistake,
      consecutiveCorrect: nextStreak,
      status: isGraduated ? 'mastered' : 'active',
      lastUserAnswer: params.userAnswer,
      lastScore: params.score,
      aiDiagnosis: params.aiFeedback?.masteryGap ?? existingMistake.aiDiagnosis,
      lastPracticedAt: now,
    };
  }

  return {
    ...state,
    attempts: nextAttempts,
    mistakes: nextMistakes,
    reviewCards: nextReviewCards,
  };
}

export interface TagWeakness {
  tag: string;
  activeCount: number;
  totalWrongCount: number;
}

/**
 * Aggregate mistake records by knowledge tag for targeted training prioritization.
 */
export function analyzeMistakeWeaknesses(
  mistakes: Record<string, MistakeRecord>,
): TagWeakness[] {
  const map = new Map<string, { activeCount: number; totalWrongCount: number }>();
  for (const m of Object.values(mistakes)) {
    if (m.status !== 'active') continue;
    for (const tag of m.tags) {
      const prev = map.get(tag) ?? { activeCount: 0, totalWrongCount: 0 };
      map.set(tag, {
        activeCount: prev.activeCount + 1,
        totalWrongCount: prev.totalWrongCount + m.wrongCount,
      });
    }
  }
  return Array.from(map.entries())
    .map(([tag, stats]) => ({ tag, ...stats }))
    .sort((a, b) => b.totalWrongCount - a.totalWrongCount || b.activeCount - a.activeCount);
}

/**
 * Build a targeted drill queue prioritizing active mistakes with highest error count and oldest practice time.
 */
export function buildTargetedDrillQueue(
  chapters: Chapter[],
  mistakes: Record<string, MistakeRecord>,
  filterChapterId?: string,
  filterTag?: string,
): { exercise: Exercise; mistake: MistakeRecord; chapterCode: string }[] {
  const exerciseLookup = new Map<string, { exercise: Exercise; chapterCode: string }>();
  for (const ch of chapters) {
    for (const ex of ch.exercises) {
      exerciseLookup.set(ex.id, { exercise: ex, chapterCode: ch.code });
    }
  }

  const queue: { exercise: Exercise; mistake: MistakeRecord; chapterCode: string }[] = [];
  for (const m of Object.values(mistakes)) {
    if (m.status !== 'active') continue;
    if (filterChapterId && m.chapterId !== filterChapterId) continue;
    if (filterTag && !m.tags.includes(filterTag)) continue;
    const found = exerciseLookup.get(m.exerciseId);
    if (found) {
      queue.push({ ...found, mistake: m });
    }
  }

  return queue.sort(
    (a, b) =>
      b.mistake.wrongCount - a.mistake.wrongCount ||
      a.mistake.lastPracticedAt - b.mistake.lastPracticedAt,
  );
}
