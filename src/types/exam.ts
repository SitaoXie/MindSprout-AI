export type ExamQuestionType = 'numeric' | 'choice' | 'multi';

export interface ExamOption {
  id: string;
  text: string;
}

export interface ExamQuestion {
  id: string;
  chapterId: string;
  chapterCode: string;
  type: ExamQuestionType;
  points: number;
  prompt: string;
  unitHint?: string;
  placeholder?: string;
  formulaRef: string;
  options?: ExamOption[];
  correctOptionIds?: string[];
  acceptedNumber?: number;
  tolerance?: number;
  displayAnswer: string;
  solutionSteps: string[];
}

export type ExamPaperKind = 'chapter-a' | 'chapter-b' | 'comprehensive';

export interface ExamPaper {
  id: string;
  kind: ExamPaperKind;
  chapterId: string | 'all';
  chapterCode: string;
  title: string;
  subtitle: string;
  focusTag: string;
  estimatedMinutes: number;
  chapterIdsIncluded: string[];
  questions: ExamQuestion[];
}

export interface ExamUserAnswer {
  numericInput?: string;
  selectedOptionIds?: string[];
}

export interface ExamQuestionGrade {
  questionId: string;
  answered: boolean;
  correct: boolean;
  score: number;
  maxScore: number;
  parsedNumeric?: number | null;
  feedback: string;
}

export interface ExamPaperGrade {
  paperId: string;
  totalScore: number;
  maxScore: number;
  pct: number;
  correctCount: number;
  answeredCount: number;
  totalCount: number;
  perQuestion: Record<string, ExamQuestionGrade>;
}

export interface ExamPaperRecord {
  paperId: string;
  attempts: number;
  bestScore: number;
  bestPct: number;
  maxScore: number;
  lastScore: number;
  lastPct: number;
  lastSubmittedAt: number;
}

export interface FormulaSheetEntry {
  id: string;
  title: string;
  formula: string;
  note: string;
  unitTitle: string;
}

export interface FormulaSheetSymbol {
  symbol: string;
  plainName: string;
  meaning: string;
}

export interface FormulaSheetChapterGroup {
  chapterId: string;
  chapterCode: string;
  chapterTitle: string;
  formulas: FormulaSheetEntry[];
  symbols: FormulaSheetSymbol[];
  traps: string[];
}
