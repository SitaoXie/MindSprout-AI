import type { ImageAttachment } from './learning';
import type { FileAttachment } from '../utils/fileAttachments';

export type AgentToolName =
  | 'get_learning_overview'
  | 'get_mistakes'
  | 'search_knowledge'
  | 'get_unit_detail'
  | 'get_weak_formulas'
  | 'search_teacher_bank'
  | 'pick_teacher_question'
  | 'update_learner_memory'
  | 'update_blackboard'
  | 'create_practice_quiz'
  | 'render_plot'
  | 'run_python'
  | 'interactive_widget'
  | 'render_diagram'
  | 'annotate_image';

export interface AgentToolCall {
  id: string;
  name: AgentToolName;
  arguments: Record<string, unknown>;
}

export interface AgentToolTrace {
  id: string;
  name: AgentToolName;
  label: string;
  arguments: Record<string, unknown>;
  summary: string;
  output: string;
  ok: boolean;
  durationMs: number;
}

export type AgentQuizKind = 'choice' | 'multi' | 'numeric' | 'short';

export interface AgentQuizOption {
  id: string;
  text: string;
}

export interface AgentQuizPayload {
  id: string;
  kind: AgentQuizKind;
  chapterCode: string;
  chapterId?: string;
  unitId?: string;
  title: string;
  sourceLabel?: string;
  teacherQuestionNumber?: number;
  prompt: string;
  options?: AgentQuizOption[];
  correctOptionIds?: string[];
  acceptedNumber?: number;
  tolerance?: number;
  unitLabel?: string;
  referenceAnswer: string;
  hint?: string;
  explanation: string;
}

export interface AgentQuizAttempt {
  selectedOptionIds?: string[];
  textAnswer?: string;
  images?: ImageAttachment[];
  checked: boolean;
  correct?: boolean;
  feedback: string;
  submittedToAgent?: boolean;
  answeredAt: number;
}

export type AgentPlotTraceType = 'line' | 'stem' | 'impulse';

export interface AgentPlotTrace {
  type: AgentPlotTraceType;
  label?: string;
  expr?: string;
  points?: [number, number][];
  pointLabels?: string[];
  xSamples?: number[];
  color?: string;
  dashed?: boolean;
  part?: 'real' | 'imag' | 'abs' | 'arg';
}

export type AgentPlotAnnotationType = 'arrow' | 'shade' | 'vline' | 'hline' | 'point' | 'text';

export interface AgentPlotAnnotation {
  type: AgentPlotAnnotationType;
  from?: [number | string, number | string];
  to?: [number | string, number | string];
  xFrom?: number | string;
  xTo?: number | string;
  x?: number | string;
  y?: number | string;
  text?: string;
  label?: string;
  color?: string;
  dashed?: boolean;
}

export interface AgentPlotPanel {
  title?: string;
  xLabel: string;
  yLabel: string;
  xVar?: string;
  xRange: [number, number];
  yRange?: [number, number];
  traces: AgentPlotTrace[];
  annotations?: AgentPlotAnnotation[];
  samples?: number;
}

export interface AgentPlotSlider {
  name: string;
  label: string;
  min: number;
  max: number;
  step: number;
  default: number;
  unit?: string;
}

export interface AgentPlotReadout {
  label: string;
  expr: string;
  unit?: string;
  precision?: number;
  alertWhenExpr?: string;
  alertText?: string;
  nominalText?: string;
}

export type AgentPlotPreset = 'sampling_aliasing' | 'pulse_sinc_scaling' | 'rotating_phasors';

export interface AgentPlotPayload {
  id: string;
  title: string;
  subtitle?: string;
  layout: 'stack' | 'side_by_side';
  preset?: AgentPlotPreset;
  panels: AgentPlotPanel[];
  sliders?: AgentPlotSlider[];
  readouts?: AgentPlotReadout[];
  caption?: string;
}

export interface AgentPythonResult {
  id: string;
  title?: string;
  purpose?: string;
  code: string;
  stdout: string;
  stderr?: string;
  resultText?: string;
  ok: boolean;
  engine: 'pyodide' | 'local-mathjs';
  durationMs: number;
}

export interface AgentDiagramPayload {
  id: string;
  title: string;
  diagramType?: string;
  code: string;
  caption?: string;
}

export type AgentImageAnnotationSeverity = 'error' | 'warning' | 'correct' | 'tip';

export interface AgentImageAnnotationBox {
  id: string;
  index: number;
  label: string;
  comment: string;
  severity: AgentImageAnnotationSeverity;
  topPct: number;
  leftPct: number;
  widthPct: number;
  heightPct: number;
}

export interface AgentAnnotatedImagePayload {
  id: string;
  title: string;
  summary?: string;
  imageId: string;
  imageName: string;
  imageDataUrl?: string;
  annotations: AgentImageAnnotationBox[];
}

export interface AgentMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  images?: ImageAttachment[];
  attachments?: FileAttachment[];
  thinking?: string;
  toolTraces?: AgentToolTrace[];
  quiz?: AgentQuizPayload;
  quizAttempt?: AgentQuizAttempt;
  plots?: AgentPlotPayload[];
  pythonRuns?: AgentPythonResult[];
  diagrams?: AgentDiagramPayload[];
  annotatedImages?: AgentAnnotatedImagePayload[];
  timestamp: number;
  durationMs?: number;
  isStreaming?: boolean;
  isError?: boolean;
  isOfflineDemo?: boolean;
}

export interface AgentMemorySummary {
  coveredTopics: string[];
  masteredPoints: string[];
  weakPoints: string[];
  quizHistory: string[];
  nextPlan: string;
  narrative: string;
  compactedMessageCount: number;
  updatedAt: number;
  version: number;
  source: 'model' | 'local' | 'manual';
}

/**
 * Cross-session persistent long-term learner profile maintained by the AI Tutor Agent
 * (tracks learning progress, known/mastered content, weak points, and unlearned topics).
 */
export interface AgentLearnerProfile {
  progressSummary: string;
  knownPoints: string[];
  weakPoints: string[];
  unlearnedPoints: string[];
  studyRecommendations: string[];
  updatedAt: number;
  version: number;
  source: 'agent' | 'local' | 'manual';
}

export interface AgentBlackboardSnapshot {
  title: string;
  content: string;
  updatedAt: number;
  version: number;
}

/**
 * Collapsible AI Tutor Blackboard ("黑板") persisted per session so reusable
 * key conclusions, intermediate results, and formulas stay visible without repeating every turn.
 */
export interface AgentBlackboard {
  title: string;
  content: string;
  updatedAt: number;
  version: number;
  collapsed?: boolean;
  /** Chronological version snapshots (oldest -> newest) so the user can switch back to earlier boards. */
  history?: AgentBlackboardSnapshot[];
  /** Currently displayed index in `history` (defaults to the latest snapshot). */
  activeIndex?: number;
}

export interface AgentSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: AgentMessage[];
  memorySummary: AgentMemorySummary | null;
  blackboard?: AgentBlackboard | null;
  /** Number of leading messages in `messages` already folded into `memorySummary`. */
  summarizedThroughIndex: number;
  autoCompact: boolean;
  compactThresholdMessages: number;
  keepRecentMessages: number;
  /** Tracks which AI Tutor capability/prompt version this session was last synced with. */
  capabilitiesVersion?: number;
  /** True when an older saved session was migrated and should actively transition to new AI Tutor tools on next turn. */
  pendingCapabilitySync?: boolean;
}

export interface AgentContextBudget {
  totalMessages: number;
  compactedMessages: number;
  activeMessages: number;
  activeRounds: number;
  compactedRounds: number;
  thresholdRounds: number;
  keepRecentRounds: number;
  activeChars: number;
  estimatedActiveTokens: number;
  summaryTokens: number;
  estimatedTotalPromptTokens: number;
  thresholdMessages: number;
  thresholdChars: number;
  usagePct: number;
  shouldCompact: boolean;
}
