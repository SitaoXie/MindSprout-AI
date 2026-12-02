export type DifficultyLevel = 1 | 2 | 3;

export type WidgetId =
  | 'entropy-bsc'
  | 'kraft-huffman'
  | 'rate-distortion'
  | 'fisher-crb'
  | 'fourier-pulse';

export type ExerciseType = 'choice' | 'multi' | 'calculation' | 'proof';

export interface ExerciseOption {
  id: string;
  text: string;
}

export interface Exercise {
  id: string;
  chapterId: string;
  unitId: string;
  type: ExerciseType;
  difficulty: DifficultyLevel;
  title: string;
  prompt: string;
  options?: ExerciseOption[];
  correctOptionIds?: string[];
  referenceAnswer: string;
  rubricPoints: string[];
  hint: string;
  tags: string[];
}

export interface SlideAsset {
  label: string;
  pdfPath: string;
  pageHint?: string;
}

export interface KnowledgeUnit {
  id: string;
  title: string;
  subtitle: string;
  difficulty: DifficultyLevel;
  estimatedMinutes: number;
  oneLiner: string;
  intuition: string;
  formalContent: string;
  boundaryTraps: string[];
  feynmanPrompt: string;
  feynmanRubric: string[];
  tags: string[];
  widgetId?: WidgetId;
}

export interface Chapter {
  id: string;
  order: number;
  moduleId: string;
  moduleTitle: string;
  code: string;
  title: string;
  subtitle: string;
  prerequisites: string[];
  slides: SlideAsset[];
  units: KnowledgeUnit[];
  exercises: Exercise[];
  isCustom?: boolean;
}

export type ReviewQuality = 0 | 1 | 2 | 3;

export interface ReviewCard {
  id: string;
  kind: 'unit' | 'mistake';
  chapterId: string;
  targetId: string;
  title: string;
  prompt: string;
  answerSummary: string;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  lapses: number;
  lastReviewedAt: number;
  nextReviewAt: number;
}

export interface AIGradeResult {
  score: number;
  passed: boolean;
  masteryGap: string;
  strengths: string[];
  weaknesses: string[];
  idealAnswerSummary: string;
  suggestedNextStep: string;
  thinking?: string;
  isLocalHeuristic?: boolean;
}

export interface ExerciseAttempt {
  exerciseId: string;
  score: number;
  passed: boolean;
  userAnswer: string;
  aiFeedback?: AIGradeResult;
  attemptedAt: number;
}

export interface FeynmanNote {
  unitId: string;
  explanation: string;
  score?: number;
  aiFeedback?: AIGradeResult;
  submittedAt: number;
}

export interface MistakeRecord {
  exerciseId: string;
  chapterId: string;
  unitId: string;
  wrongCount: number;
  consecutiveCorrect: number;
  status: 'active' | 'mastered';
  lastUserAnswer: string;
  lastScore: number;
  aiDiagnosis?: string;
  tags: string[];
  firstMistakeAt: number;
  lastPracticedAt: number;
}

export interface LearningState {
  completedUnitIds: string[];
  attempts: Record<string, ExerciseAttempt>;
  feynmanNotes: Record<string, FeynmanNote>;
  reviewCards: Record<string, ReviewCard>;
  mistakes: Record<string, MistakeRecord>;
  studyStreakDays: number;
  lastStudyDate: string;
}

export interface BoundaryRecommendation {
  chapterId: string;
  chapterCode: string;
  unitId: string;
  title: string;
  category: 'mistake-urgent' | 'review-due' | 'frontier-next';
  reason: string;
  priority: number;
}

export type AIProviderPreset =
  | 'ollama'
  | 'lmstudio'
  | 'deepseek'
  | 'openai'
  | 'siliconflow'
  | 'gemini'
  | 'custom';

export type AIStyleId = 'pragmatic' | 'feynman' | 'rigorous' | 'mistake-doctor';

export type ThinkingEffort = 'default' | 'off' | 'low' | 'medium' | 'high';

export type AppThemeId = 'academic' | 'dark' | 'paper' | 'stealth';

export interface ReviewReminderSettings {
  enabled: boolean;
  browserNotification: boolean;
  checkIntervalMinutes: number;
  snoozedUntil?: number;
}

export interface DueReminderSummary {
  dueTotal: number;
  dueMistakeCount: number;
  dueUnitCount: number;
  nextDueAt: number | null;
  urgentCardTitle: string | null;
}

export interface AIModelOption {
  id: string;
  label?: string;
  ownedBy?: string;
}

export interface AIConfig {
  preset: AIProviderPreset;
  protocol: 'openai' | 'gemini';
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
  thinkingEffort: ThinkingEffort;
  showThinkingByDefault: boolean;
}

export interface AIMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  thinking?: string;
  style?: AIStyleId;
  contextLabel?: string;
  timestamp: number;
  durationMs?: number;
  isStreaming?: boolean;
  isError?: boolean;
}
