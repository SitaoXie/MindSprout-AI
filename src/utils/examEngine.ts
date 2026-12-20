import type { Chapter } from '../types/learning';
import type {
  ExamPaper,
  ExamPaperGrade,
  ExamPaperRecord,
  ExamQuestion,
  ExamQuestionGrade,
  ExamUserAnswer,
  FormulaSheetChapterGroup,
  FormulaSheetEntry,
  FormulaSheetSymbol,
} from '../types/exam';
import { getUnitGuide } from '../data/unitGuides';

export const EXAM_RECORDS_STORAGE_KEY = 'infosci_exam_papers_state_v1';

export const QUICK_MATH_CONSTANTS: { label: string; value: string }[] = [
  { label: '$\\log_2 2$', value: '$1$' },
  { label: '$\\log_2 3$', value: '$\\approx 1.585$' },
  { label: '$\\log_2 4$', value: '$2$' },
  { label: '$\\log_2 5$', value: '$\\approx 2.322$' },
  { label: '$\\log_2 8$', value: '$3$' },
  { label: '$\\log_2 10$', value: '$\\approx 3.322$' },
  { label: '$\\ln 2$', value: '$\\approx 0.693$' },
  { label: '$\\ln 10$', value: '$\\approx 2.303$' },
  { label: '$h_b(0.5)$', value: '$1$' },
  { label: '$h_b(0.25)$', value: '$\\approx 0.811$' },
  { label: '$h_b(0.11)$', value: '$\\approx 0.500$' },
  { label: '$h_b(0.1)$', value: '$\\approx 0.469$' },
];

/**
 * Safely parse numeric, negative, fraction (e.g. "3/4", "-1/2"), or percentage ("25%") input.
 * Uses strict regex parsing — zero eval.
 */
export function parseNumericInput(raw: string | undefined | null): number | null {
  if (!raw) return null;
  const normalized = raw
    .trim()
    .replace(/－|—|–/g, '-')
    .replace(/＋/g, '+')
    .replace(/／/g, '/')
    .replace(/．|。/g, '.')
    .replace(/％/g, '%')
    .replace(/\s+/g, '');

  if (!normalized) return null;

  // Fraction: a/b
  const fracMatch = normalized.match(/^([+-]?\d+(?:\.\d+)?)\/([+-]?\d+(?:\.\d+)?)$/);
  if (fracMatch) {
    const num = Number(fracMatch[1]);
    const den = Number(fracMatch[2]);
    if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) return null;
    const val = num / den;
    return Number.isFinite(val) ? val : null;
  }

  // Percentage: a%
  const pctMatch = normalized.match(/^([+-]?\d+(?:\.\d+)?)%$/);
  if (pctMatch) {
    const val = Number(pctMatch[1]) / 100;
    return Number.isFinite(val) ? val : null;
  }

  // Plain integer or decimal
  const plainMatch = normalized.match(/^([+-]?\d+(?:\.\d+)?)$/);
  if (plainMatch) {
    const val = Number(plainMatch[1]);
    return Number.isFinite(val) ? val : null;
  }

  return null;
}

export function gradeExamQuestion(
  question: ExamQuestion,
  answer: ExamUserAnswer | undefined
): ExamQuestionGrade {
  const maxScore = question.points;

  if (question.type === 'numeric') {
    const raw = answer?.numericInput ?? '';
    if (!raw.trim()) {
      return {
        questionId: question.id,
        answered: false,
        correct: false,
        score: 0,
        maxScore,
        parsedNumeric: null,
        feedback: '未作答：请参考右侧公式栏代入计算后填入数值（支持小数或分数）。',
      };
    }

    const parsed = parseNumericInput(raw);
    if (parsed === null) {
      return {
        questionId: question.id,
        answered: true,
        correct: false,
        score: 0,
        maxScore,
        parsedNumeric: null,
        feedback: '输入格式无法识别：请填写纯数字、小数或分数（例如 1.5、3/2、-0.5、25%）。',
      };
    }

    const target = question.acceptedNumber ?? 0;
    const tol = question.tolerance ?? 0.02;
    const diff = Math.abs(parsed - target);
    const correct = diff <= tol + 1e-9;

    return {
      questionId: question.id,
      answered: true,
      correct,
      score: correct ? maxScore : 0,
      maxScore,
      parsedNumeric: parsed,
      feedback: correct
        ? '计算正确！已精准套用核心公式并得出目标数值。'
        : `你的计算值（${Number(parsed.toFixed(4))}）与标准结果有偏差，对照下方步骤核对代入与底数。`,
    };
  }

  // Single choice or multiple choice
  const selected = Array.from(new Set(answer?.selectedOptionIds ?? [])).sort();
  if (selected.length === 0) {
    return {
      questionId: question.id,
      answered: false,
      correct: false,
      score: 0,
      maxScore,
      feedback: '未作答：请先选择选项后再核对。',
    };
  }

  const expected = Array.from(new Set(question.correctOptionIds ?? [])).sort();
  const correct =
    selected.length === expected.length &&
    selected.every((id, index) => id === expected[index]);

  return {
    questionId: question.id,
    answered: true,
    correct,
    score: correct ? maxScore : 0,
    maxScore,
    feedback: correct
      ? '判断正确！你准确抓住了这条结论的成立条件与物理含义。'
      : question.type === 'multi'
        ? `多选题漏选或错选（你选了 ${selected.join('、')}，标准答案为 ${expected.join('、')}），核对下方逐项解析。`
        : `选错了（你选了 ${selected.join('、')}，标准答案为 ${expected.join('、')}），结合公式与下方拆解快速纠偏。`,
  };
}

export function gradeExamPaper(
  paper: ExamPaper,
  answers: Record<string, ExamUserAnswer>
): ExamPaperGrade {
  const perQuestion: Record<string, ExamQuestionGrade> = {};
  let totalScore = 0;
  let maxScore = 0;
  let correctCount = 0;
  let answeredCount = 0;

  for (const q of paper.questions) {
    const result = gradeExamQuestion(q, answers[q.id]);
    perQuestion[q.id] = result;
    totalScore += result.score;
    maxScore += result.maxScore;
    if (result.correct) correctCount += 1;
    if (result.answered) answeredCount += 1;
  }

  const pct = maxScore > 0 ? Math.round((totalScore / maxScore) * 100) : 0;

  return {
    paperId: paper.id,
    totalScore,
    maxScore,
    pct,
    correctCount,
    answeredCount,
    totalCount: paper.questions.length,
    perQuestion,
  };
}

/**
 * Build a clean, deduplicated semi-open-book formula sheet for a paper directly from
 * the app's canonical UNIT_GUIDES and BUILT_IN_CHAPTERS definitions.
 */
export function buildPaperFormulaSheet(
  paper: ExamPaper,
  chapters: Chapter[]
): FormulaSheetChapterGroup[] {
  const groups: FormulaSheetChapterGroup[] = [];

  for (const chId of paper.chapterIdsIncluded) {
    const ch = chapters.find((c) => c.id === chId);
    if (!ch) continue;

    const formulas: FormulaSheetEntry[] = [];
    const seenFormulaKeys = new Set<string>();
    const symbols: FormulaSheetSymbol[] = [];
    const seenSymbols = new Set<string>();
    const traps: string[] = [];

    for (const unit of ch.units) {
      const guide = getUnitGuide(unit.id);

      const addedFromGuide = Boolean(guide && guide.coreFormulas.length > 0);
      if (guide) {
        guide.coreFormulas.forEach((cf, idx) => {
          const normFormula = cf.formula.replace(/\s+/g, '');
          if (!seenFormulaKeys.has(normFormula)) {
            seenFormulaKeys.add(normFormula);
            formulas.push({
              id: `${unit.id}-cf-${idx}`,
              title: cf.title,
              formula: cf.formula,
              note: cf.oneLineRead,
              unitTitle: unit.title,
            });
          }
        });

        guide.symbolGlossary.forEach((sym) => {
          if (!seenSymbols.has(sym.symbol)) {
            seenSymbols.add(sym.symbol);
            symbols.push(sym);
          }
        });
      }

      if (!addedFromGuide && unit.memoryCards) {
        unit.memoryCards.forEach((mc, idx) => {
          const normFormula = mc.formula.replace(/\s+/g, '');
          if (!seenFormulaKeys.has(normFormula)) {
            seenFormulaKeys.add(normFormula);
            formulas.push({
              id: `${unit.id}-mc-${idx}`,
              title: mc.name,
              formula: mc.formula,
              note: mc.condition ?? unit.oneLiner,
              unitTitle: unit.title,
            });
          }
        });
      }

      // Include top 1-2 boundary traps per unit so the sheet stays concise and high-signal
      unit.boundaryTraps.slice(0, 2).forEach((trap) => {
        if (!traps.includes(trap)) {
          traps.push(trap);
        }
      });
    }

    groups.push({
      chapterId: ch.id,
      chapterCode: ch.code,
      chapterTitle: ch.title,
      formulas,
      symbols: symbols.slice(0, 10),
      traps: traps.slice(0, 4),
    });
  }

  return groups;
}

export function loadExamRecords(): Record<string, ExamPaperRecord> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(EXAM_RECORDS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, ExamPaperRecord>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveExamRecord(
  existing: Record<string, ExamPaperRecord>,
  grade: ExamPaperGrade
): Record<string, ExamPaperRecord> {
  const prev = existing[grade.paperId];
  const nextRecord: ExamPaperRecord = {
    paperId: grade.paperId,
    attempts: (prev?.attempts ?? 0) + 1,
    bestScore: Math.max(prev?.bestScore ?? 0, grade.totalScore),
    bestPct: Math.max(prev?.bestPct ?? 0, grade.pct),
    maxScore: grade.maxScore,
    lastScore: grade.totalScore,
    lastPct: grade.pct,
    lastSubmittedAt: Date.now(),
  };

  const next = {
    ...existing,
    [grade.paperId]: nextRecord,
  };

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(EXAM_RECORDS_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore storage quota / private mode failures
  }

  return next;
}
