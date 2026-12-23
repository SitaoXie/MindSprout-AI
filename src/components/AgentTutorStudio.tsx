import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Bot,
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Eye,
  EyeOff,
  FileText,
  History,
  ImagePlus,
  Loader2,
  Paperclip,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Send,
  Settings2,
  Sigma,
  Sparkles,
  Square,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import type { AIConfig, Chapter, ImageAttachment, LearningState } from '../types/learning';
import type {
  AgentMemorySummary,
  AgentMessage,
  AgentQuizAttempt,
  AgentQuizPayload,
  AgentSession,
  AgentToolTrace,
} from '../types/agent';
import { streamAIChat, type ChatMessageInput } from '../utils/aiClient';
import { buildMasterFormulaCatalog, computeFormulaStats, loadFormulaMastery } from '../utils/formulaVault';
import { loadExamRecords } from '../utils/examEngine';
import { loadTeacherBankProgress } from '../utils/teacherBank';
import { computeChapterMastery, getDueReviewCards } from '../utils/srs';
import {
  executeAgentTool,
  parseAgentToolCalls,
  type AgentToolContext,
} from '../utils/agentTools';
import {
  applyMemoryCompaction,
  buildAgentModelMessages,
  buildLocalMemorySummary,
  buildSummaryPromptMessages,
  computeAgentContextBudget,
  createAgentSession,
  getCompactionSlice,
  loadAgentSessions,
  parseAgentSummaryResponse,
  runOfflineDemoAgentTurn,
  saveAgentSessions,
  shouldAutoCompact,
  updateSessionCompactionSettings,
} from '../utils/agentMemory';
import {
  extractClipboardImageFiles,
  MAX_IMAGE_ATTACHMENTS,
  processImageFiles,
} from '../utils/imageInput';
import {
  ACCEPTED_ATTACHMENT_EXTENSIONS,
  AGENT_FORMULA_SNIPPETS,
  buildDefaultMediaPrompt,
  formatFileSize,
  insertFormulaAtCursor,
  MAX_FILE_ATTACHMENTS,
  processMixedFiles,
  type FileAttachment,
} from '../utils/fileAttachments';
import {
  findLastEditableUserMessageIndex,
  rewindMessagesBeforeUserTurn,
} from '../utils/chatMessageEdit';
import { MarkdownMath } from './MarkdownMath';
import { AgentQuizCard } from './AgentQuizCard';
import { AgentMemoryPanel } from './AgentMemoryPanel';

interface AgentTutorStudioProps {
  chapters: Chapter[];
  learningState: LearningState;
  aiConfig: AIConfig;
  nowMs: number;
  pendingMission?: { prompt: string; nonce: number } | null;
  onOpenAIConfig: () => void;
  onJumpToUnit: (chapterId: string, unitId: string) => void;
}

const MAX_TOOL_ROUNDS = 4;

const QUICK_MISSIONS: {
  id: string;
  title: string;
  subtitle: string;
  prompt: string;
  featured?: boolean;
}[] = [
  {
    id: 'teacher-bank',
    title: '老师 1044 题库靶向抽题（精校公式版）',
    subtitle: '从已校对的 1,044 道老师练习题中按章节/题型直抽原题，考完对照精校公式答案并连环追问',
    prompt:
      '请先调用 search_teacher_bank 检索老师 1044 精校题库的未掌握题目，然后调用 pick_teacher_question 为我抽取 1 道经典的计算或推导原题考我（先不要剧透参考答案），等我作答后逐步点评追问！',
    featured: true,
  },
  {
    id: 'diagnose',
    title: '全局诊断 + 靶向出题',
    subtitle: '查看 U01–U11 进度、错题与薄弱公式，现场出 1 道最值当的互动题',
    prompt:
      '请你先调用工具查看我的全局学情、错题记录和薄弱公式，定位我现在最需要补齐的 1 个关键考点，并直接给我出 1 道互动题开始对话教学。',
  },
  {
    id: 'mistakes',
    title: '基于错题本连环追问',
    subtitle: '读取活跃错题的失分原因，换角度出变式题并苏格拉底式纠偏',
    prompt:
      '请先检索我的错题记录；如果有错题，请针对我错得最多的考点出一道变式互动题（不要直接剧透答案）；如果暂无错题，请挑一个闭卷高频陷阱考点考我。',
  },
  {
    id: 'formulas',
    title: '薄弱公式现学现算',
    subtitle: '从公式串记库挑出未牢记公式，出一道数值代入计算题巩固记忆',
    prompt:
      '请查看我目前待巩固或未背的公式，挑一条最核心的闭卷计算公式，直接出一道数值计算互动题让我手算并检验。',
  },
  {
    id: 'cross-chapter',
    title: '跨章串讲与概念辨析',
    subtitle: '把香农熵、KL散度、率失真、Fisher信息、卡尔曼或量子比特串起来考',
    prompt:
      '请检索全课程核心知识点，设计一道跨章对比或概念辨析互动题（例如信息论与统计推断、傅里叶采样与状态估计、经典比特与量子比特的联系），考考我是否真的融会贯通。',
  },
];

export const AgentTutorStudio: React.FC<AgentTutorStudioProps> = ({
  chapters,
  learningState,
  aiConfig,
  nowMs,
  pendingMission,
  onOpenAIConfig,
  onJumpToUnit,
}) => {
  const [sessions, setSessions] = useState<AgentSession[]>(() => {
    const loaded = loadAgentSessions();
    if (loaded.length > 0) return loaded;
    return [createAgentSession('全局学情诊断与对话教学')];
  });
  const [activeSessionId, setActiveSessionId] = useState<string>(() => sessions[0]?.id ?? '');
  const [input, setInput] = useState('');
  const [attachedImages, setAttachedImages] = useState<ImageAttachment[]>([]);
  const [attachedFiles, setAttachedFiles] = useState<FileAttachment[]>([]);
  const [mediaWarning, setMediaWarning] = useState<string | null>(null);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [showFormulaBar, setShowFormulaBar] = useState(false);
  const [showFormulaPreview, setShowFormulaPreview] = useState(true);
  const [lightboxImage, setLightboxImage] = useState<ImageAttachment | null>(null);
  const [expandedAttachmentIds, setExpandedAttachmentIds] = useState<Record<string, boolean>>({});
  const [offlineDemoMode, setOfflineDemoMode] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [runPhase, setRunPhase] = useState<string>('');
  const [isCompacting, setIsCompacting] = useState(false);
  const [compactNotice, setCompactNotice] = useState<string | null>(null);
  const [showArchivedMessages, setShowArchivedMessages] = useState(false);
  const [mobileMemoryOpen, setMobileMemoryOpen] = useState(false);
  const [expandedTraces, setExpandedTraces] = useState<Record<string, boolean>>({});
  const [expandedThinking, setExpandedThinking] = useState<Record<string, boolean>>({});

  const abortRef = useRef<AbortController | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const composerInputRef = useRef<HTMLTextAreaElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastMissionNonceRef = useRef<number>(0);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) ?? sessions[0],
    [sessions, activeSessionId],
  );

  const lastEditableUserIndex = useMemo(
    () =>
      activeSession
        ? findLastEditableUserMessageIndex(
            activeSession.messages,
            activeSession.summarizedThroughIndex,
          )
        : -1,
    [activeSession],
  );
  const lastEditableUserMessage =
    activeSession && lastEditableUserIndex >= 0
      ? activeSession.messages[lastEditableUserIndex]
      : null;

  useEffect(() => {
    saveAgentSessions(sessions);
  }, [sessions]);

  useEffect(() => {
    if (!activeSession && sessions.length > 0) {
      setActiveSessionId(sessions[0].id);
    }
  }, [activeSession, sessions]);

  // Global learning snapshot for tool context & right panel
  const formulaMastery = useMemo(() => loadFormulaMastery(), [learningState, nowMs]);
  const examRecords = useMemo(() => loadExamRecords(), [learningState, nowMs]);
  const teacherBankProgress = useMemo(() => loadTeacherBankProgress(), [learningState, nowMs]);

  const toolContext = useMemo<AgentToolContext>(
    () => ({
      chapters,
      learningState,
      formulaMastery,
      examRecords,
      teacherBankProgress,
      nowMs,
    }),
    [chapters, learningState, formulaMastery, examRecords, teacherBankProgress, nowMs],
  );

  const globalSnapshot = useMemo(() => {
    const totalUnits = chapters.reduce((sum, ch) => sum + ch.units.length, 0);
    const completedUnits = learningState.completedUnitIds.length;
    const activeMistakes = Object.values(learningState.mistakes).filter(
      (m) => m.status === 'active',
    ).length;
    const dueCards = getDueReviewCards(learningState.reviewCards, nowMs).length;
    const formulas = buildMasterFormulaCatalog(chapters);
    const formulaStats = computeFormulaStats(formulas, formulaMastery);

    const sortedByWeakness = [...chapters].sort(
      (a, b) => computeChapterMastery(a, learningState) - computeChapterMastery(b, learningState),
    );
    const weakest = sortedByWeakness[0];

    return {
      completedUnits,
      totalUnits,
      activeMistakes,
      dueCards,
      masteredFormulas: formulaStats.mastered,
      totalFormulas: formulaStats.total,
      topWeakChapterCode: weakest?.code,
      topWeakChapterTitle: weakest?.title,
    };
  }, [chapters, learningState, formulaMastery, nowMs]);

  const budget = useMemo(
    () => computeAgentContextBudget(activeSession),
    [activeSession],
  );

  const canManualCompact = useMemo(() => {
    const { messagesToCompact } = getCompactionSlice(activeSession, true);
    return messagesToCompact.length >= 1 && !isRunning;
  }, [activeSession, isRunning]);

  const updateSessionById = (
    sessionId: string,
    updater: (prev: AgentSession) => AgentSession,
  ) => {
    setSessions((prev) =>
      prev.map((s) => (s.id === sessionId ? updater(s) : s)),
    );
  };

  const handleCreateSession = () => {
    if (isRunning) return;
    const next = createAgentSession(`对话教学 ${sessions.length + 1}`);
    setSessions((prev) => [next, ...prev]);
    setActiveSessionId(next.id);
    setEditingMessageId(null);
    setShowArchivedMessages(false);
    setCompactNotice(null);
  };

  const handleDeleteSession = (sessionId: string) => {
    if (isRunning) return;
    setEditingMessageId(null);
    setSessions((prev) => {
      const remaining = prev.filter((s) => s.id !== sessionId);
      if (remaining.length === 0) {
        const fresh = createAgentSession('全局学情诊断与对话教学');
        setActiveSessionId(fresh.id);
        return [fresh];
      }
      if (activeSessionId === sessionId) {
        setActiveSessionId(remaining[0].id);
      }
      return remaining;
    });
  };

  /**
   * Compress older trajectory messages into a structured long-term pedagogical memory card.
   * Uses the user's configured AI model when online; falls back cleanly to local deterministic extraction.
   */
  const runMemoryCompaction = async (
    targetSession: AgentSession,
    options?: { forceManual?: boolean; preferLocal?: boolean },
  ): Promise<AgentSession> => {
    const { messagesToCompact, nextSummarizedThroughIndex } = getCompactionSlice(
      targetSession,
      Boolean(options?.forceManual),
    );
    if (messagesToCompact.length === 0) {
      return targetSession;
    }

    setIsCompacting(true);
    setRunPhase('正在总结压缩历史轨迹为长期记忆...');
    setCompactNotice(null);

    try {
      let nextSummary: AgentMemorySummary;
      const useLocalOnly = Boolean(options?.preferLocal || offlineDemoMode);

      if (useLocalOnly) {
        nextSummary = buildLocalMemorySummary(targetSession.memorySummary, messagesToCompact);
      } else {
        try {
          const summaryMessages = buildSummaryPromptMessages(
            targetSession.memorySummary,
            messagesToCompact,
          );
          const res = await streamAIChat(
            { ...aiConfig, temperature: 0.2 },
            summaryMessages,
            { onUpdate: () => {} },
          );
          nextSummary = parseAgentSummaryResponse(
            res.content,
            targetSession.memorySummary,
            messagesToCompact,
          );
        } catch {
          // Graceful fallback so long trajectory still compresses cleanly even if model endpoint is unreachable
          nextSummary = buildLocalMemorySummary(targetSession.memorySummary, messagesToCompact);
        }
      }

      const compactedSession = applyMemoryCompaction(
        targetSession,
        nextSummary,
        nextSummarizedThroughIndex,
      );
      updateSessionById(targetSession.id, () => compactedSession);
      setCompactNotice(
        `已将 ${messagesToCompact.length} 条历史对话压缩进长期记忆（v${nextSummary.version} · ${
          nextSummary.source === 'model' ? '模型总结' : '本地提炼'
        }），后续仅携带记忆卡与最近 ${compactedSession.messages.length - compactedSession.summarizedThroughIndex} 条轨迹。`,
      );
      return compactedSession;
    } finally {
      setIsCompacting(false);
      setRunPhase('');
    }
  };

  const handleManualCompact = async () => {
    if (!activeSession || isRunning || isCompacting) return;
    await runMemoryCompaction(activeSession, { forceManual: true });
  };

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsRunning(false);
    setRunPhase('');
  };

  const startEditMessage = (target: AgentMessage) => {
    if (isRunning) {
      handleStop();
    }
    setEditingMessageId(target.id);
    setInput(target.content);
    setAttachedImages(target.images ? [...target.images] : []);
    setAttachedFiles(target.attachments ? [...target.attachments] : []);
    setMediaWarning(null);
    requestAnimationFrame(() => {
      const el = composerInputRef.current;
      if (el) {
        el.focus();
        const len = target.content.length;
        el.setSelectionRange(len, len);
      }
    });
  };

  const cancelEditMessage = () => {
    setEditingMessageId(null);
    setInput('');
    setAttachedImages([]);
    setAttachedFiles([]);
    setMediaWarning(null);
  };

  const handleStopAndEdit = () => {
    handleStop();
    if (lastEditableUserMessage) {
      startEditMessage(lastEditableUserMessage);
    }
  };

  const handleAddImageFiles = async (files: FileList | File[]) => {
    setMediaWarning(null);
    const { attachments, warning } = await processImageFiles(files, attachedImages.length);
    if (warning) setMediaWarning(warning);
    if (attachments.length > 0) {
      setAttachedImages((prev) => [...prev, ...attachments].slice(0, MAX_IMAGE_ATTACHMENTS));
    }
  };

  const handleAddMixedFiles = async (files: FileList | File[]) => {
    setMediaWarning(null);
    const { images, attachments, warnings } = await processMixedFiles(
      files,
      attachedImages.length,
      attachedFiles.length,
    );
    if (warnings.length > 0) setMediaWarning(warnings.join(' '));
    if (images.length > 0) {
      setAttachedImages((prev) => [...prev, ...images].slice(0, MAX_IMAGE_ATTACHMENTS));
    }
    if (attachments.length > 0) {
      setAttachedFiles((prev) => [...prev, ...attachments].slice(0, MAX_FILE_ATTACHMENTS));
    }
  };

  const handleInsertFormula = (snippet: string, cursorOffset?: number) => {
    const el = composerInputRef.current;
    if (!el) {
      setInput((prev) => prev + snippet);
      return;
    }
    const start = el.selectionStart ?? input.length;
    const end = el.selectionEnd ?? input.length;
    const { nextValue, nextCursor } = insertFormulaAtCursor(
      input,
      snippet,
      start,
      end,
      cursorOffset,
    );
    setInput(nextValue);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextCursor, nextCursor);
    });
  };

  const sendUserMessage = async (
    rawText: string,
    options?: {
      forceOfflineDemo?: boolean;
      overrideImages?: ImageAttachment[];
      overrideAttachments?: FileAttachment[];
      fromComposer?: boolean;
      replaceFromMessageId?: string;
    },
  ) => {
    const imgsToSend =
      options?.overrideImages ?? (options?.fromComposer ? attachedImages : []);
    const filesToSend =
      options?.overrideAttachments ?? (options?.fromComposer ? attachedFiles : []);
    const trimmed = rawText.trim();
    if ((!trimmed && imgsToSend.length === 0 && filesToSend.length === 0) || isRunning || !activeSession) {
      return;
    }
    const text = trimmed || buildDefaultMediaPrompt(imgsToSend.length, filesToSend.length);
    const replaceId =
      options?.replaceFromMessageId ?? (options?.fromComposer ? editingMessageId ?? undefined : undefined);

    const useOffline = Boolean(options?.forceOfflineDemo || offlineDemoMode);
    if (options?.forceOfflineDemo && !offlineDemoMode) {
      setOfflineDemoMode(true);
    }

    if (options?.fromComposer) {
      setInput('');
      setAttachedImages([]);
      setAttachedFiles([]);
      setMediaWarning(null);
      setEditingMessageId(null);
    }
    setCompactNotice(null);
    setIsRunning(true);

    const sessionId = activeSession.id;
    let workingSession = activeSession;

    // 0. If editing a previous user turn, cleanly rewind before that turn so aborted/stale replies are replaced
    if (replaceId) {
      const rewind = rewindMessagesBeforeUserTurn(
        workingSession.messages,
        replaceId,
        workingSession.summarizedThroughIndex,
      );
      if (rewind.found) {
        workingSession = {
          ...workingSession,
          messages: rewind.truncatedMessages,
        };
      }
    }

    // 1. Auto-compact older trajectory before sending if over context budget
    if (shouldAutoCompact(workingSession)) {
      workingSession = await runMemoryCompaction(workingSession, {
        forceManual: false,
        preferLocal: useOffline,
      });
    }

    // 2. Append user message + placeholder assistant message
    const userMsg: AgentMessage = {
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      role: 'user',
      content: text,
      images: imgsToSend.length > 0 ? imgsToSend : undefined,
      attachments: filesToSend.length > 0 ? filesToSend : undefined,
      timestamp: Date.now(),
    };
    const assistantMsgId = `a-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const assistantPlaceholder: AgentMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      toolTraces: [],
      timestamp: Date.now(),
      isStreaming: true,
      isOfflineDemo: useOffline,
    };

    const nextTitle =
      workingSession.messages.length === 0
        ? text.replace(/\s+/g, ' ').slice(0, 18) + (text.length > 18 ? '…' : '')
        : workingSession.title;

    workingSession = {
      ...workingSession,
      title: nextTitle,
      updatedAt: Date.now(),
      messages: [...workingSession.messages, userMsg, assistantPlaceholder],
    };
    updateSessionById(sessionId, () => workingSession);

    setTimeout(() => {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 30);

    const startedAt = Date.now();

    // Branch A: Transparent Offline Local Tool-Chain Preview
    if (useOffline) {
      setRunPhase('Agent 正在调用本地工具检索学情与错题...');
      const demo = runOfflineDemoAgentTurn(text, toolContext, workingSession, {
        images: imgsToSend,
        attachments: filesToSend,
      });
      updateSessionById(sessionId, (prev) => ({
        ...prev,
        updatedAt: Date.now(),
        messages: prev.messages.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,
                content: demo.content,
                toolTraces: demo.toolTraces,
                quiz: demo.quiz,
                isStreaming: false,
                isOfflineDemo: true,
                durationMs: Date.now() - startedAt,
              }
            : m,
        ),
      }));
      setIsRunning(false);
      setRunPhase('');
      return;
    }

    // Branch B: Real Multi-Step ReAct Agent Loop via streamAIChat
    const controller = new AbortController();
    abortRef.current = controller;

    // Session snapshot BEFORE assistant placeholder for building clean model messages
    const sessionForPrompt: AgentSession = {
      ...workingSession,
      messages: workingSession.messages.filter((m) => m.id !== assistantMsgId),
    };

    const intraTurnMessages: ChatMessageInput[] = [];
    const accumulatedTraces: AgentToolTrace[] = [];
    let accumulatedThinking = '';
    let latestQuiz: AgentQuizPayload | undefined;
    let finalCleanText = '';

    try {
      for (let round = 1; round <= MAX_TOOL_ROUNDS; round += 1) {
        setRunPhase(
          round === 1
            ? 'Agent 正在分析请求并规划工具调用...'
            : `Agent 正在基于检索结果继续推理（第 ${round} 步）...`,
        );

        const promptMessages = buildAgentModelMessages(sessionForPrompt, intraTurnMessages);

        const streamRes = await streamAIChat(aiConfig, promptMessages, {
          signal: controller.signal,
          onUpdate: ({ content, thinking }) => {
            // Hide raw <tool_call> XML tags while streaming so the user sees clean prose
            const previewClean = content
              .replace(/<tool_call>[\s\S]*?(?:<\/tool_call>|$)/gi, '')
              .replace(/```(?:tool_call|tool)[\s\S]*?(?:```|$)/gi, '')
              .trim();
            updateSessionById(sessionId, (prev) => ({
              ...prev,
              messages: prev.messages.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      content: previewClean || m.content,
                      thinking: [accumulatedThinking, thinking].filter(Boolean).join('\n\n'),
                      toolTraces: [...accumulatedTraces],
                      quiz: latestQuiz,
                      isStreaming: true,
                    }
                  : m,
              ),
            }));
          },
        });

        if (streamRes.thinking.trim()) {
          accumulatedThinking = [accumulatedThinking, streamRes.thinking.trim()]
            .filter(Boolean)
            .join('\n\n---\n\n');
        }

        const { toolCalls, cleanText } = parseAgentToolCalls(streamRes.content);

        if (toolCalls.length === 0) {
          finalCleanText = cleanText || streamRes.content.trim();
          break;
        }

        // Execute all tool calls requested in this round
        const roundToolResults: string[] = [];
        let hasRetrievalTool = false;

        for (const call of toolCalls) {
          setRunPhase(`Agent 正在调用工具：${call.name}...`);
          if (call.name !== 'create_practice_quiz' && call.name !== 'pick_teacher_question') {
            hasRetrievalTool = true;
          }
          const outcome = executeAgentTool(call, toolContext);
          accumulatedTraces.push(outcome.trace);
          if (outcome.emittedQuiz) {
            latestQuiz = outcome.emittedQuiz;
          }
          roundToolResults.push(
            `<tool_result name="${call.name}">\n${outcome.trace.output}\n</tool_result>`,
          );
        }

        updateSessionById(sessionId, (prev) => ({
          ...prev,
          messages: prev.messages.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  content: cleanText || m.content,
                  thinking: accumulatedThinking,
                  toolTraces: [...accumulatedTraces],
                  quiz: latestQuiz,
                  isStreaming: true,
                }
              : m,
          ),
        }));

        // If the model ONLY emitted a quiz-rendering tool and already wrote a clear prompt message, finish now
        if (!hasRetrievalTool && latestQuiz && cleanText.length >= 16) {
          finalCleanText = cleanText;
          break;
        }

        // Feed tool results back into the ReAct loop for the next reasoning step
        intraTurnMessages.push({
          role: 'assistant',
          content: streamRes.content,
        });
        intraTurnMessages.push({
          role: 'user',
          content: `${roundToolResults.join('\n\n')}\n\n请基于以上工具返回的真实数据继续教学。如果已调用 create_practice_quiz 或 pick_teacher_question，请用简洁中文引导作答且不要剧透答案。`,
        });

        if (round === MAX_TOOL_ROUNDS) {
          finalCleanText =
            cleanText ||
            (latestQuiz
              ? '我已结合你的全局学情生成了下方互动题，请直接尝试作答，随后发给我点评！'
              : '已完成工具检索，请展开上方「Agent 工具执行轨迹」查看详情，或继续追问。');
        }
      }

      updateSessionById(sessionId, (prev) => ({
        ...prev,
        updatedAt: Date.now(),
        messages: prev.messages.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,
                content:
                  finalCleanText ||
                  (latestQuiz ? '我已为你准备好下方的靶向互动题，先试着作答吧！' : '已完成分析。'),
                thinking: accumulatedThinking || undefined,
                toolTraces: accumulatedTraces,
                quiz: latestQuiz,
                isStreaming: false,
                durationMs: Date.now() - startedAt,
              }
            : m,
        ),
      }));
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      const errMsg = err instanceof Error ? err.message : String(err);

      updateSessionById(sessionId, (prev) => ({
        ...prev,
        updatedAt: Date.now(),
        messages: prev.messages.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,
                content: isAbort
                  ? m.content || '已中止本次 Agent 执行。'
                  : `无法连接当前配置的 AI 接口（${aiConfig.model} @ ${aiConfig.baseUrl}）：${errMsg}\n\n你可以在右上角检查「AI 接口配置」，或直接点击下方按钮切换为**本地离线演练模式**体验真实学情工具链与记忆压缩。`,
                toolTraces: accumulatedTraces,
                quiz: latestQuiz,
                isStreaming: false,
                isError: !isAbort,
                durationMs: Date.now() - startedAt,
              }
            : m,
        ),
      }));
    } finally {
      abortRef.current = null;
      setIsRunning(false);
      setRunPhase('');
    }
  };

  const handleUpdateQuizAttempt = (messageId: string, attempt: AgentQuizAttempt) => {
    if (!activeSession) return;
    updateSessionById(activeSession.id, (prev) => ({
      ...prev,
      updatedAt: Date.now(),
      messages: prev.messages.map((m) =>
        m.id === messageId ? { ...m, quizAttempt: attempt } : m,
      ),
    }));
  };

  const handleSubmitQuizToAgent = (quiz: AgentQuizPayload, attempt: AgentQuizAttempt) => {
    const answerText =
      quiz.kind === 'choice' || quiz.kind === 'multi'
        ? (attempt.selectedOptionIds ?? []).join('、')
        : attempt.textAnswer || (attempt.images?.length ? '[已附手写推导图片]' : '');
    const verdict =
      attempt.correct === true ? '核对结果：正确' : attempt.correct === false ? '核对结果：有误' : '待导师点评';
    const followUp = `我对互动题「${quiz.chapterCode} · ${quiz.title}」的作答是：${answerText}（${verdict}）。请结合我的作答做简短精准点评，并决定是追问一个关键陷阱还是出下一道靶向题。`;
    void sendUserMessage(followUp, { overrideImages: attempt.images });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Escape' && editingMessageId) {
      e.preventDefault();
      cancelEditMessage();
      return;
    }
    if (
      e.key === 'ArrowUp' &&
      !input &&
      attachedImages.length === 0 &&
      attachedFiles.length === 0 &&
      !editingMessageId &&
      !isRunning &&
      lastEditableUserMessage
    ) {
      e.preventDefault();
      startEditMessage(lastEditableUserMessage);
      return;
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendUserMessage(input, { fromComposer: true });
    }
  };

  // Auto-launch incoming teaching mission (e.g. "交给 AI 导师出题" from the 1,044 Teacher Question Bank)
  useEffect(() => {
    if (!pendingMission || pendingMission.nonce === lastMissionNonceRef.current) return;
    if (!activeSession || isRunning) return;
    lastMissionNonceRef.current = pendingMission.nonce;
    void sendUserMessage(pendingMission.prompt);
  }, [pendingMission, activeSession, isRunning]);

  if (!activeSession) return null;

  const archivedMessages = activeSession.messages.slice(0, activeSession.summarizedThroughIndex);
  const activeMessages = activeSession.messages.slice(activeSession.summarizedThroughIndex);

  const renderMessageItem = (msg: AgentMessage, isArchived: boolean) => {
    const isUser = msg.role === 'user';
    const tracesExpanded = Boolean(expandedTraces[msg.id]);
    const thinkExpanded = Boolean(expandedThinking[msg.id]);
    const isBeingEdited = editingMessageId === msg.id;
    const isAbortedReply =
      !isUser && !msg.isStreaming && msg.content.trim() === '已中止本次 Agent 执行。';

    return (
      <article
        key={msg.id}
        className={`min-w-0 overflow-x-hidden rounded-lg border p-4 transition-colors ${
          isArchived ? 'opacity-75' : ''
        } ${
          isBeingEdited ? 'ring-2 ring-amber-400/80 border-amber-300' : ''
        } ${
          isUser
            ? 'border-sky-200 bg-sky-50/50 ml-4 sm:ml-10'
            : msg.isError
              ? 'border-rose-200 bg-rose-50/60 mr-0 sm:mr-6'
              : 'border-slate-200 bg-white mr-0 sm:mr-6'
        }`}
      >
        <div className="flex items-center justify-between gap-2 mb-2 text-[11px] text-slate-500">
          <div className="flex items-center gap-1.5 font-semibold text-slate-700">
            {isUser ? (
              <span>我</span>
            ) : (
              <>
                <Bot className="h-3.5 w-3.5 text-sky-700" />
                <span>AI 导师 Agent</span>
                {msg.isOfflineDemo && (
                  <span className="font-mono text-[10px] font-normal text-amber-700">
                    · 离线工具演练
                  </span>
                )}
              </>
            )}
            {isArchived && (
              <span className="font-mono text-[10px] font-normal text-slate-500">
                · 已压缩归档
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {isUser && !isArchived && (
              isBeingEdited ? (
                <span className="font-semibold text-amber-700">正在下方修改...</span>
              ) : (
                <button
                  type="button"
                  onClick={() => startEditMessage(msg)}
                  aria-label="修改该条提问并重新发送"
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-500 hover:bg-sky-100/70 hover:text-sky-800 transition-colors cursor-pointer"
                >
                  <Pencil className="h-3 w-3" />
                  <span>修改重问</span>
                </button>
              )
            )}
            {msg.durationMs !== undefined && !msg.isStreaming && (
              <span className="font-mono tabular-nums">{(msg.durationMs / 1000).toFixed(1)}s</span>
            )}
          </div>
        </div>

        {/* Transparent Agent Tool Execution Traces */}
        {!isUser && msg.toolTraces && msg.toolTraces.length > 0 && (
          <div
            data-testid="agent-tool-trace"
            className="mb-3 rounded-md border border-slate-200 bg-slate-50/80"
          >
            <button
              type="button"
              aria-expanded={tracesExpanded}
              onClick={() =>
                setExpandedTraces((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }))
              }
              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:text-sky-800 cursor-pointer"
            >
              <span className="flex items-center gap-1.5 min-w-0">
                <Wrench className="h-3.5 w-3.5 text-sky-700 shrink-0" />
                <span className="truncate">
                  Agent 执行轨迹（已调用 {msg.toolTraces.length} 个工具：
                  {msg.toolTraces.map((t) => t.label).join(' → ')}）
                </span>
              </span>
              {tracesExpanded ? (
                <ChevronUp className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5 shrink-0" />
              )}
            </button>

            {tracesExpanded && (
              <div className="border-t border-slate-200 divide-y divide-slate-200/80 px-3 py-2 space-y-2">
                {msg.toolTraces.map((trace) => (
                  <div key={trace.id} className="pt-2 first:pt-0 text-[11px] space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800">
                        {trace.label}{' '}
                        <code className="font-mono text-[10px] text-slate-500">
                          {trace.name}({JSON.stringify(trace.arguments)})
                        </code>
                      </span>
                      <span className="font-mono text-emerald-700">{trace.summary}</span>
                    </div>
                    <pre className="whitespace-pre-wrap break-words rounded border border-slate-200 bg-white p-2 font-mono text-[11px] text-slate-600 max-h-40 overflow-y-auto">
                      {trace.output}
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Optional Collapsible Thinking Chain */}
        {!isUser && msg.thinking && (
          <div className="mb-3 rounded-md border border-slate-200 bg-slate-50/60">
            <button
              type="button"
              aria-expanded={thinkExpanded}
              onClick={() =>
                setExpandedThinking((prev) => ({ ...prev, [msg.id]: !prev[msg.id] }))
              }
              className="flex w-full items-center justify-between px-3 py-1.5 text-[11px] font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <span className="flex items-center gap-1.5">
                <Brain className="h-3.5 w-3.5 text-slate-500" />
                <span>模型思考过程</span>
              </span>
              {thinkExpanded ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
            {thinkExpanded && (
              <div className="border-t border-slate-200 px-3 py-2 text-xs text-slate-600 whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto">
                {msg.thinking}
              </div>
            )}
          </div>
        )}

        {/* Uploaded Images & File Attachments on Message */}
        {((msg.images && msg.images.length > 0) || (msg.attachments && msg.attachments.length > 0)) && (
          <div className="mb-2.5 space-y-2">
            {msg.images && msg.images.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {msg.images.map((img) => (
                    <button
                      key={img.id}
                      type="button"
                      onClick={() => setLightboxImage(img)}
                      aria-label={`查看图片 ${img.name}`}
                      title={`点击查看大图：${img.name}`}
                      className="group relative overflow-hidden rounded-md border border-slate-200 bg-slate-50 hover:border-sky-500 transition-colors cursor-pointer"
                    >
                      <img
                        src={img.dataUrl}
                        alt={img.name}
                        className="h-20 w-auto max-w-[220px] object-contain"
                      />
                    </button>
                ))}
              </div>
            )}

            {msg.attachments && msg.attachments.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {msg.attachments.map((att) => {
                  const attKey = `${msg.id}:${att.id}`;
                  const isExpanded = Boolean(expandedAttachmentIds[attKey]);
                  const canExpand = att.kind === 'text' && Boolean(att.textContent);
                  return (
                    <div
                      key={att.id}
                      className="max-w-full rounded-md border border-slate-200 bg-white text-xs"
                    >
                      <div className="flex items-center gap-1.5 px-2.5 py-1.5">
                        <FileText className="h-3.5 w-3.5 text-sky-700 shrink-0" />
                        <span className="font-medium text-slate-800 truncate max-w-[200px]">
                          {att.name}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400 shrink-0">
                          {att.kind === 'pdf' ? 'PDF' : '文本'} · {formatFileSize(att.sizeBytes)}
                        </span>
                        {canExpand && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedAttachmentIds((prev) => ({
                                ...prev,
                                [attKey]: !prev[attKey],
                              }))
                            }
                            className="ml-1 text-[11px] font-medium text-sky-700 hover:underline shrink-0 cursor-pointer"
                          >
                            {isExpanded ? '收起' : '预览'}
                          </button>
                        )}
                      </div>
                      {isExpanded && att.textContent && (
                        <pre className="border-t border-slate-100 bg-slate-50/70 px-2.5 py-2 font-mono text-[11px] text-slate-600 whitespace-pre-wrap break-words max-h-40 overflow-y-auto">
                          {att.textContent.slice(0, 4000)}
                          {att.textContent.length > 4000 ? '\n...(预览截断，发送时携带完整内容)' : ''}
                        </pre>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Message Body */}
        <div className="text-sm text-slate-900 leading-relaxed">
          {msg.content ? (
            <MarkdownMath content={msg.content} />
          ) : msg.isStreaming ? (
            <span className="inline-flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-700" />
              <span>{runPhase || 'Agent 正在思考...'}</span>
            </span>
          ) : null}
        </div>

        {/* Helpful Offline Retry & Edit-Previous CTAs on Error or Manual Abort */}
        {(msg.isError || isAbortedReply) && (
          <div className="mt-3 flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/80">
            {lastEditableUserMessage && !isArchived && (
              <button
                type="button"
                onClick={() => startEditMessage(lastEditableUserMessage)}
                className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50/80 px-2.5 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5 text-amber-700" />
                <span>修改上一条并重发</span>
              </button>
            )}
            {msg.isError && (
              <>
                <button
                  type="button"
                  onClick={onOpenAIConfig}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:border-sky-500 cursor-pointer"
                >
                  <Settings2 className="h-3.5 w-3.5 text-sky-700" />
                  <span>检查 AI 接口配置</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const msgIndex = activeSession.messages.findIndex((item) => item.id === msg.id);
                    const prevUser =
                      msgIndex > 0
                        ? [...activeSession.messages.slice(0, msgIndex)]
                            .reverse()
                            .find((item) => item.role === 'user')
                        : undefined;
                    void sendUserMessage(
                      prevUser?.content || '请使用本地工具诊断我的全局学情与错题，并出一道互动题。',
                      { forceOfflineDemo: true },
                    );
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>改用本地离线演练模式</span>
                </button>
              </>
            )}
          </div>
        )}

        {/* Interactive Inline Quiz Card emitted by create_practice_quiz */}
        {!isUser && msg.quiz && (
          <AgentQuizCard
            quiz={msg.quiz}
            attempt={msg.quizAttempt}
            disabled={isRunning}
            onUpdateAttempt={(att) => handleUpdateQuizAttempt(msg.id, att)}
            onSubmitToAgent={handleSubmitQuizToAgent}
            onJumpToUnit={onJumpToUnit}
          />
        )}
      </article>
    );
  };

  return (
    <main className="mx-auto max-w-[1380px] px-4 sm:px-6 py-5 space-y-4">
      {/* Top Workspace Control Bar */}
      <section className="rounded-lg border border-slate-200 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-base font-bold tracking-tight text-slate-950 flex items-center gap-2">
              <Bot className="h-4.5 w-4.5 text-sky-700 shrink-0" />
              <span>AI 导师 Agent · 对话式靶向教学</span>
            </h1>
            <span className="text-xs text-slate-500 font-mono">
              {offlineDemoMode ? '本地离线演练模式' : `${aiConfig.model}`}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            自主调取全局知识点、错题记录与薄弱公式，现场出互动题追问，并自动总结压缩长对话记忆。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Session selector */}
          <label htmlFor="agent-session-select" className="sr-only">
            切换教学会话
          </label>
          <select
            id="agent-session-select"
            value={activeSession.id}
            onChange={(e) => {
              setActiveSessionId(e.target.value);
              setEditingMessageId(null);
              setShowArchivedMessages(false);
            }}
            className="max-w-[180px] rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-sky-600 focus:outline-none"
          >
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}（{s.messages.length}）
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={isRunning}
            onClick={handleCreateSession}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:border-sky-500 hover:text-sky-800 disabled:opacity-40 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>新会话</span>
          </button>

          {sessions.length > 1 && (
            <button
              type="button"
              aria-label="删除当前教学会话"
              disabled={isRunning}
              onClick={() => handleDeleteSession(activeSession.id)}
              className="rounded-md border border-slate-300 bg-white p-1.5 text-slate-500 hover:border-rose-300 hover:text-rose-700 disabled:opacity-40 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setOfflineDemoMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              offlineDemoMode
                ? 'border-amber-300 bg-amber-50/80 text-amber-900'
                : 'border-slate-300 bg-white text-slate-700 hover:border-sky-500'
            }`}
            title="开启后无需连网即可用真实课程与错题数据体验 Agent 工具链与记忆压缩"
          >
            <Cpu className="h-3.5 w-3.5" />
            <span>{offlineDemoMode ? '离线演练：开' : '离线演练'}</span>
          </button>

          {/* Mobile Memory Drawer Toggle */}
          <button
            type="button"
            onClick={() => setMobileMemoryOpen((v) => !v)}
            className="lg:hidden inline-flex items-center gap-1.5 rounded-md border border-sky-300 bg-sky-50/70 px-2.5 py-1.5 text-xs font-semibold text-sky-800 cursor-pointer"
          >
            <Archive className="h-3.5 w-3.5" />
            <span>{mobileMemoryOpen ? '隐藏记忆卡' : '记忆与压缩'}</span>
          </button>
        </div>
      </section>

      {/* Mobile Collapsible Memory Panel */}
      {mobileMemoryOpen && (
        <div className="lg:hidden">
          <AgentMemoryPanel
            memorySummary={activeSession.memorySummary}
            budget={budget}
            autoCompact={activeSession.autoCompact}
            isCompacting={isCompacting}
            canManualCompact={canManualCompact}
            snapshot={globalSnapshot}
            onToggleAutoCompact={() =>
              updateSessionById(activeSession.id, (prev) => ({
                ...prev,
                autoCompact: !prev.autoCompact,
              }))
            }
            onChangeCompactionRounds={(patch) =>
              updateSessionById(activeSession.id, (prev) =>
                updateSessionCompactionSettings(prev, patch),
              )
            }
            onCompactNow={() => void handleManualCompact()}
            onUpdateMemory={(next) =>
              updateSessionById(activeSession.id, (prev) => ({
                ...prev,
                memorySummary: next,
                updatedAt: Date.now(),
              }))
            }
            onClearMemory={() =>
              updateSessionById(activeSession.id, (prev) => ({
                ...prev,
                memorySummary: null,
                summarizedThroughIndex: 0,
                updatedAt: Date.now(),
              }))
            }
            onQuickPrompt={(p) => {
              setMobileMemoryOpen(false);
              void sendUserMessage(p);
            }}
          />
        </div>
      )}

      {/* Main 2-Column Desktop Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left/Main Teaching Thread (8 cols) */}
        <section className="lg:col-span-8 flex flex-col rounded-lg border border-slate-200 bg-white overflow-hidden lg:h-[calc(100vh-10.75rem)] lg:min-h-[540px]">
          {/* Compact Notice Banner */}
          {compactNotice && (
            <div className="flex items-center justify-between gap-2 border-b border-emerald-200 bg-emerald-50/70 px-4 py-2 text-xs text-emerald-900 shrink-0">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                <span>{compactNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setCompactNotice(null)}
                className="text-[11px] font-semibold text-emerald-800 hover:underline shrink-0 cursor-pointer"
              >
                知道了
              </button>
            </div>
          )}

          {/* Conversation Timeline */}
          <div className="flex-1 min-h-[220px] max-h-[62vh] lg:max-h-none p-4 sm:p-5 space-y-4 overflow-y-auto bg-slate-50/40">
            {activeSession.messages.length === 0 ? (
              <div className="py-4 space-y-5">
                <div className="space-y-1.5">
                  <div className="text-sm font-bold text-slate-900">
                    选择一个教学任务，Agent 会先调用本地工具诊断你的真实学情再出题
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    支持多步工具调用（全局进度 / 错题本 / 134 条核心公式 / 1,044 题精校老师练习库抽题 / 现场出互动题），并在长对话中自动或手动将旧轨迹总结压缩为长期记忆。
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {QUICK_MISSIONS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      disabled={isRunning}
                      onClick={() => void sendUserMessage(m.prompt)}
                      className={`rounded-lg border p-3.5 text-left transition-colors cursor-pointer space-y-1 ${
                        m.featured
                          ? 'sm:col-span-2 border-sky-300 bg-sky-50/50 hover:border-sky-500 hover:bg-sky-50'
                          : 'border-slate-200 bg-white hover:border-sky-500 hover:bg-sky-50/30'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">{m.title}</span>
                        {m.featured && (
                          <span className="font-mono text-[10px] font-semibold text-sky-700">
                            1044 题已精校入库
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 leading-relaxed">
                        {m.subtitle}
                      </div>
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-xs">
                  <div className="text-slate-600">
                    还没配置在线 API 或本机 Ollama？可以先零门槛运行一次真实学情或老师题库抽题演练：
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isRunning}
                      onClick={() =>
                        void sendUserMessage(
                          '请调用 pick_teacher_question 从老师 1044 精校题库中给我抽一道经典计算题考我。',
                          { forceOfflineDemo: true },
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-md border border-sky-300 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100 transition-colors cursor-pointer"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>离线体验老师题库抽题</span>
                    </button>
                    <button
                      type="button"
                      disabled={isRunning}
                      onClick={() =>
                        void sendUserMessage(
                          '请查看我的全局学情、错题记录与薄弱公式，出一道互动题考我。',
                          { forceOfflineDemo: true },
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-800 transition-colors cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>离线模拟体验 Agent 工具链</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* Archived & Folded Messages Boundary */}
                {archivedMessages.length > 0 && (
                  <div
                    data-testid="agent-compacted-divider"
                    className="rounded-md border border-slate-200 bg-white px-3.5 py-2.5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 text-slate-700 font-medium">
                        <History className="h-3.5 w-3.5 text-sky-700 shrink-0" />
                        <span>
                          以上{' '}
                          <strong className="font-mono text-sky-700">
                            {archivedMessages.length}
                          </strong>{' '}
                          条历史轨迹已压缩进右侧长期记忆（不再原始送入模型）
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowArchivedMessages((v) => !v)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:underline cursor-pointer"
                      >
                        <span>{showArchivedMessages ? '折叠归档记录' : '展开查看原文'}</span>
                        {showArchivedMessages ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>

                    {showArchivedMessages && (
                      <div className="space-y-3 border-t border-slate-100 pt-3">
                        {archivedMessages.map((msg) => renderMessageItem(msg, true))}
                      </div>
                    )}
                  </div>
                )}

                {/* Active Un-summarized Messages */}
                {activeMessages.map((msg) => renderMessageItem(msg, false))}
              </>
            )}
            <div ref={scrollEndRef} />
          </div>

          {/* Bottom Multimodal Composer (Images, File Attachments, LaTeX Formulas) */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!isDraggingFiles) setIsDraggingFiles(true);
            }}
            onDragLeave={(e) => {
              if (e.currentTarget === e.target) setIsDraggingFiles(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingFiles(false);
              if (e.dataTransfer.files?.length) {
                void handleAddMixedFiles(e.dataTransfer.files);
              }
            }}
            className={`relative shrink-0 border-t border-slate-200 bg-white p-3 space-y-2 transition-colors ${
              isDraggingFiles ? 'bg-sky-50/70 ring-2 ring-inset ring-sky-400' : ''
            }`}
          >
            {isDraggingFiles && (
              <div className="pointer-events-none flex items-center justify-center rounded-md border border-dashed border-sky-400 bg-sky-50/90 py-2.5 text-xs font-semibold text-sky-800">
                松开即可附加图片、PDF 或笔记/代码附件
              </div>
            )}

            {runPhase && (
              <div className="flex items-center gap-2 text-xs text-sky-800 font-medium">
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                <span>{runPhase}</span>
              </div>
            )}

            {/* Hidden File Pickers */}
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              multiple
              aria-label="上传图片给 AI 导师"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) {
                  void handleAddImageFiles(e.target.files);
                }
                e.target.value = '';
              }}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_ATTACHMENT_EXTENSIONS}
              multiple
              aria-label="上传附件给 AI 导师"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) {
                  void handleAddMixedFiles(e.target.files);
                }
                e.target.value = '';
              }}
            />

            {/* Pending Images & File Attachments Tray */}
            {(attachedImages.length > 0 || attachedFiles.length > 0 || mediaWarning) && (
              <div
                data-testid="agent-composer-attachments"
                className="rounded-md border border-slate-200 bg-slate-50/70 px-2.5 py-2 space-y-1.5 max-h-28 overflow-y-auto"
              >
                <div className="flex flex-wrap items-center gap-2">
                  {attachedImages.map((img) => (
                    <div key={img.id} className="relative">
                      <button
                        type="button"
                        onClick={() => setLightboxImage(img)}
                        aria-label={`预览图片 ${img.name}`}
                        title={`预览图片：${img.name}`}
                        className="block overflow-hidden rounded border border-slate-200 bg-white cursor-pointer"
                      >
                        <img
                          src={img.dataUrl}
                          alt={img.name}
                          className="h-12 w-auto max-w-[140px] object-contain"
                        />
                      </button>
                      <button
                        type="button"
                        aria-label={`移除图片 ${img.name}`}
                        onClick={() => {
                          setAttachedImages((prev) => prev.filter((item) => item.id !== img.id));
                          setMediaWarning(null);
                        }}
                        className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900 text-white hover:bg-rose-600 cursor-pointer"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    </div>
                  ))}

                  {attachedFiles.map((att) => (
                    <div
                      key={att.id}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700"
                    >
                      <FileText className="h-3.5 w-3.5 text-sky-700 shrink-0" />
                      <span className="font-medium truncate max-w-[160px]">{att.name}</span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {att.kind === 'pdf' ? 'PDF' : '文本'} · {formatFileSize(att.sizeBytes)}
                      </span>
                      <button
                        type="button"
                        aria-label={`移除附件 ${att.name}`}
                        onClick={() => {
                          setAttachedFiles((prev) => prev.filter((item) => item.id !== att.id));
                          setMediaWarning(null);
                        }}
                        className="rounded p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>

                {mediaWarning && (
                  <div className="text-[11px] text-amber-800">{mediaWarning}</div>
                )}
              </div>
            )}

            {/* Toggleable Formula Quick-Insert Toolbar */}
            {showFormulaBar && (
              <div
                data-testid="agent-formula-bar"
                className="rounded-md border border-slate-200 bg-slate-50/80 px-2.5 py-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1">
                    {AGENT_FORMULA_SNIPPETS.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        title={item.title}
                        onClick={() => handleInsertFormula(item.snippet, item.cursorOffset)}
                        className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[11px] text-slate-700 hover:border-sky-400 hover:text-sky-700 transition-colors cursor-pointer"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowFormulaPreview((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 cursor-pointer shrink-0"
                  >
                    {showFormulaPreview ? (
                      <EyeOff className="h-3 w-3" />
                    ) : (
                      <Eye className="h-3 w-3" />
                    )}
                    <span>{showFormulaPreview ? '隐藏预览' : '公式预览'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Live KaTeX Preview Strip (shows whenever formula bar is open with preview on, or when user types $ math) */}
            {showFormulaPreview && (showFormulaBar || input.includes('$')) && input.trim() && (
              <div
                data-testid="agent-formula-preview"
                className="rounded-md border border-sky-200/80 bg-sky-50/40 px-3 py-1.5 text-xs text-slate-800 max-h-24 overflow-y-auto"
              >
                <div className="mb-0.5 text-[10px] font-semibold uppercase tracking-wider text-sky-700">
                  KaTeX 公式实时预览
                </div>
                <MarkdownMath content={input} compact />
              </div>
            )}

            {/* Active Edit-Previous-Message Banner */}
            {editingMessageId && (
              <div
                data-testid="agent-edit-banner"
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-300 bg-amber-50/90 px-3 py-1.5 text-xs text-amber-950"
              >
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Pencil className="h-3.5 w-3.5 text-amber-700 shrink-0" />
                  <span>正在修改上一条提问（发送后将替换原提问及其后续回复，按 Esc 取消）</span>
                </span>
                <button
                  type="button"
                  onClick={cancelEditMessage}
                  className="text-xs font-semibold text-amber-800 hover:underline cursor-pointer"
                >
                  取消修改
                </button>
              </div>
            )}

            {/* Compact Composer Action Bar (Images / Attachments / Formulas / Edit Previous) */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => imageInputRef.current?.click()}
                  title={`上传题目截图或手写推导照片（也支持 Ctrl+V 直接粘贴，最多 ${MAX_IMAGE_ATTACHMENTS} 张）`}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-sky-400 hover:bg-sky-50/60 hover:text-sky-800 disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <ImagePlus className="h-3.5 w-3.5 text-sky-700" />
                  <span>
                    图片{attachedImages.length > 0 ? ` (${attachedImages.length})` : ''}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => fileInputRef.current?.click()}
                  title={`上传 PDF 课件、Markdown/TXT 笔记、LaTeX 或代码附件（最多 ${MAX_FILE_ATTACHMENTS} 个）`}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-sky-400 hover:bg-sky-50/60 hover:text-sky-800 disabled:opacity-40 transition-colors cursor-pointer"
                >
                  <Paperclip className="h-3.5 w-3.5 text-sky-700" />
                  <span>
                    附件{attachedFiles.length > 0 ? ` (${attachedFiles.length})` : ''}
                  </span>
                </button>

                <button
                  type="button"
                  aria-pressed={showFormulaBar}
                  onClick={() => setShowFormulaBar((v) => !v)}
                  title="打开 LaTeX 常用公式快捷输入与 KaTeX 实时预览"
                  className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    showFormulaBar
                      ? 'border-sky-500 bg-sky-50 text-sky-800'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-sky-400 hover:bg-sky-50/60 hover:text-sky-800'
                  }`}
                >
                  <Sigma className="h-3.5 w-3.5 text-sky-700" />
                  <span>公式</span>
                </button>

                {!editingMessageId && lastEditableUserMessage && !isRunning && (
                  <button
                    type="button"
                    onClick={() => startEditMessage(lastEditableUserMessage)}
                    title="修改上一条提问并重新发送（空输入框按 ↑ 键也可快速召回）"
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-amber-400 hover:bg-amber-50/70 hover:text-amber-900 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-amber-700" />
                    <span>修改上一条</span>
                  </button>
                )}
              </div>

              <span className="text-[11px] text-slate-400">
                支持 Ctrl+V 贴图、拖拽 PDF/笔记、$LaTeX$ 公式 · 空输入按 ↑ 改上一条
              </span>
            </div>

            <div className="flex items-end gap-2">
              <div className="flex-1">
                <label htmlFor="agent-composer-input" className="sr-only">
                  输入给 AI 导师 Agent 的问题或教学指令
                </label>
                <textarea
                  ref={composerInputRef}
                  id="agent-composer-input"
                  rows={2}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  onPaste={(e) => {
                    const pastedImgs = extractClipboardImageFiles(e.clipboardData);
                    if (pastedImgs.length > 0) {
                      e.preventDefault();
                      void handleAddImageFiles(pastedImgs);
                    }
                  }}
                  placeholder={
                    editingMessageId
                      ? '修改你的提问内容后按 Enter 重新发送（Shift+Enter 换行，Esc 取消修改）...'
                      : '告诉 AI 导师你想练哪章、排查哪道错题，或直接输入 $LaTeX$ 公式 / 粘贴手写推导图（Enter 发送，Shift+Enter 换行）...'
                  }
                  className={`w-full rounded-md border px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none resize-none ${
                    editingMessageId
                      ? 'border-amber-400 bg-amber-50/30 focus:border-amber-500'
                      : 'border-slate-300 bg-white focus:border-sky-600'
                  }`}
                />
              </div>

              {isRunning ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  {lastEditableUserMessage && (
                    <button
                      type="button"
                      onClick={handleStopAndEdit}
                      title="中断当前生成并立即修改刚才发出的提问"
                      className="inline-flex h-10 items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-3 text-xs font-semibold text-amber-950 hover:bg-amber-100 transition-colors cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>停止并修改</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleStop}
                    className="inline-flex h-10 items-center gap-1.5 rounded-md bg-rose-700 px-3.5 text-xs font-semibold text-white hover:bg-rose-800 transition-colors cursor-pointer"
                  >
                    <Square className="h-3.5 w-3.5" />
                    <span>停止</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!input.trim() && attachedImages.length === 0 && attachedFiles.length === 0}
                  onClick={() => void sendUserMessage(input, { fromComposer: true })}
                  className={`inline-flex h-10 items-center gap-1.5 rounded-md px-4 text-xs font-semibold text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0 ${
                    editingMessageId
                      ? 'bg-amber-600 hover:bg-amber-700'
                      : 'bg-slate-900 hover:bg-sky-800'
                  }`}
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{editingMessageId ? '修改并重发' : '发送'}</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
              <span>
                当前活跃轨迹{' '}
                <strong className="font-mono text-slate-700">
                  {budget.activeRounds}/{budget.thresholdRounds}
                </strong>{' '}
                轮（{budget.activeMessages} 条）· 约{' '}
                <strong className="font-mono text-slate-700">
                  {budget.estimatedTotalPromptTokens.toLocaleString()}
                </strong>{' '}
                tokens
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={!canManualCompact || isCompacting}
                  onClick={() => void handleManualCompact()}
                  className="inline-flex items-center gap-1 font-semibold text-sky-700 hover:underline disabled:opacity-40 disabled:no-underline cursor-pointer"
                >
                  <Sparkles className="h-3 w-3" />
                  <span>总结压缩当前记忆</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenAIConfig}
                  className="hover:text-slate-800 cursor-pointer"
                >
                  模型设置
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Right Sticky Memory & Context Compression Column (4 cols on desktop) */}
        <div className="hidden lg:block lg:col-span-4 lg:sticky lg:top-[72px]">
          <AgentMemoryPanel
            memorySummary={activeSession.memorySummary}
            budget={budget}
            autoCompact={activeSession.autoCompact}
            isCompacting={isCompacting}
            canManualCompact={canManualCompact}
            snapshot={globalSnapshot}
            onToggleAutoCompact={() =>
              updateSessionById(activeSession.id, (prev) => ({
                ...prev,
                autoCompact: !prev.autoCompact,
              }))
            }
            onChangeCompactionRounds={(patch) =>
              updateSessionById(activeSession.id, (prev) =>
                updateSessionCompactionSettings(prev, patch),
              )
            }
            onCompactNow={() => void handleManualCompact()}
            onUpdateMemory={(next) =>
              updateSessionById(activeSession.id, (prev) => ({
                ...prev,
                memorySummary: next,
                updatedAt: Date.now(),
              }))
            }
            onClearMemory={() =>
              updateSessionById(activeSession.id, (prev) => ({
                ...prev,
                memorySummary: null,
                summarizedThroughIndex: 0,
                updatedAt: Date.now(),
              }))
            }
            onQuickPrompt={(p) => void sendUserMessage(p)}
          />
        </div>
      </div>

      {/* Image Lightbox Modal */}
      {lightboxImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`预览图片 ${lightboxImage.name}`}
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[88vh] max-w-4xl overflow-hidden rounded-lg border border-slate-700 bg-slate-900 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-4 border-b border-slate-800 px-4 py-2.5 text-xs text-slate-200">
              <span className="truncate font-mono">{lightboxImage.name}</span>
              <button
                type="button"
                aria-label="关闭图片预览"
                onClick={() => setLightboxImage(null)}
                className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-3 bg-slate-950 flex items-center justify-center">
              <img
                src={lightboxImage.dataUrl}
                alt={lightboxImage.name}
                className="max-h-[76vh] max-w-full object-contain rounded"
              />
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
