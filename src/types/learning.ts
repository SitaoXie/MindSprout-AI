export type DifficultyLevel = 1 | 2 | 3;

export type WidgetId =
  | 'i-diagram'
  | 'entropy-bsc'
  | 'kl-asymmetry'
  | 'kraft-huffman'
  | 'huffman-tree'
  | 'rate-distortion'
  | 'fisher-crb'
  | 'mdl-tradeoff'
  | 'fourier-synth'
  | 'fourier-pulse'
  | 'sampling-aliasing'
  | 'kalman-loop'
  | 'kalman-1d'
  | 'quantum-qubit';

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

export interface WorkedExample {
  title: string;
  question: string;
  steps: string[];
  takeaway: string;
}

export interface FormulaMemoryCard {
  name: string;
  formula: string;
  condition?: string;
}

export interface SymbolGlossaryItem {
  symbol: string;
  plainName: string;
  meaning: string;
}

export interface CoreFormulaCard {
  title: string;
  formula: string;
  oneLineRead: string;
}

export interface WarmupExample {
  title: string;
  setup: string;
  steps: string[];
  result: string;
}

export interface QuickCheckQuestion {
  question: string;
  options: { id: string; text: string }[];
  correctOptionId: string;
  explanation: string;
}

export interface UnitPedagogicalGuide {
  prerequisiteTip: string;
  coreFormulas: CoreFormulaCard[];
  symbolGlossary: SymbolGlossaryItem[];
  warmupExample: WarmupExample;
  quickCheck: QuickCheckQuestion;
}

export interface ChapterVideoRec {
  title: string;
  creator: string;
  platform: 'B站' | 'YouTube';
  durationHint: string;
  focus: string;
  url: string;
}

export interface ChapterBridgeGuide {
  fromPrevious: string;
  chapterMission: string;
  examPayoff: string;
  videos: ChapterVideoRec[];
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
  workedExample?: WorkedExample;
  memoryCards?: FormulaMemoryCard[];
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

export type AIConnectionMode = 'direct-first' | 'direct-only' | 'proxy';

export interface AIConfig {
  preset: AIProviderPreset;
  protocol: 'openai' | 'gemini';
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
  thinkingEffort: ThinkingEffort;
  showThinkingByDefault: boolean;
  connectionMode?: AIConnectionMode;
}

export interface ImageAttachment {
  id: string;
  name: string;
  mimeType: string;
  dataUrl: string;
}

export interface AIMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  images?: ImageAttachment[];
  thinking?: string;
  style?: AIStyleId;
  contextLabel?: string;
  timestamp: number;
  durationMs?: number;
  isStreaming?: boolean;
  isError?: boolean;
}

export interface AIChatSession {
  id: string;
  chapterId: string;
  chapterCode: string;
  unitId: string;
  unitTitle: string;
  title: string;
  messages: AIMessage[];
  createdAt: number;
  updatedAt: number;
}

