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
  | 'create_practice_quiz';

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

export interface AgentSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: AgentMessage[];
  memorySummary: AgentMemorySummary | null;
  /** Number of leading messages in `messages` already folded into `memorySummary`. */
  summarizedThroughIndex: number;
  autoCompact: boolean;
  compactThresholdMessages: number;
  keepRecentMessages: number;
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
