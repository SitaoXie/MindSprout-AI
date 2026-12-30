import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Bot,
  Brain,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Cpu,
  Eye,
  EyeOff,
  FileText,
  History,
  ImagePlus,
  Loader2,
  Maximize2,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  Paperclip,
  Pencil,
  Play,
  Plus,
  Presentation,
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
  AgentAnnotatedImagePayload,
  AgentBlackboard,
  AgentDiagramPayload,
  AgentLearnerProfile,
  AgentMemorySummary,
  AgentMessage,
  AgentPlotPayload,
  AgentPythonResult,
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
  detectSimulatedToolCallLines,
  executeAgentToolAsync,
  parseAgentToolCalls,
  stripSimulatedToolCallLines,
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
import { copyTextToClipboard } from '../utils/clipboard';
import { loadLearnerProfile, saveLearnerProfile } from '../utils/learnerProfile';
import {
  clampBlackboardHeight,
  clampFontSizePx,
  clampVisualScalePct,
  DEFAULT_AGENT_CHAT_FONT_SIZE,
  DEFAULT_BLACKBOARD_FONT_SIZE,
  DEFAULT_BLACKBOARD_HEIGHT,
  DEFAULT_VISUAL_SCALE_PCT,
  getBlackboardHistory,
  MAX_TUTOR_FONT_SIZE,
  MAX_VISUAL_SCALE_PCT,
  MIN_BLACKBOARD_HEIGHT,
  MIN_TUTOR_FONT_SIZE,
  MIN_VISUAL_SCALE_PCT,
  stepBlackboardVersion,
  switchBlackboardVersion,
  VISUAL_SCALE_STEP_PCT,
} from '../utils/blackboard';
import { collectSessionImages } from '../utils/imageAnnotator';
import { MarkdownMath } from './MarkdownMath';
import { AgentQuizCard } from './AgentQuizCard';
import { AgentMemoryPanel } from './AgentMemoryPanel';
import { AgentPlotCard } from './AgentPlotCard';
import { AgentPythonCard } from './AgentPythonCard';
import { AgentDiagramCard } from './AgentDiagramCard';
import { AgentAnnotatedImageCard } from './AgentAnnotatedImageCard';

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
const AGENT_COMPOSER_HEIGHT_KEY = 'infosci_agent_composer_height_v1';
const AGENT_BLACKBOARD_HEIGHT_KEY = 'infosci_agent_blackboard_height_v1';
const AGENT_RIGHT_PANEL_COLLAPSED_KEY = 'infosci_agent_right_panel_collapsed_v1';
const AGENT_CHAT_FONT_SIZE_KEY = 'infosci_agent_chat_font_size_v1';
const AGENT_BLACKBOARD_FONT_SIZE_KEY = 'infosci_agent_blackboard_font_size_v1';
const AGENT_VISUAL_SCALE_PCT_KEY = 'infosci_agent_visual_scale_pct_v1';
const MIN_AGENT_COMPOSER_HEIGHT = 64;
const MAX_AGENT_COMPOSER_HEIGHT = 360;
const DEFAULT_AGENT_COMPOSER_HEIGHT = 76;
const EXPANDED_AGENT_COMPOSER_HEIGHT = 210;

function loadStoredAgentComposerHeight(): number {
  if (typeof window === 'undefined') return DEFAULT_AGENT_COMPOSER_HEIGHT;
  try {
    const raw = window.localStorage.getItem(AGENT_COMPOSER_HEIGHT_KEY);
    if (!raw) return DEFAULT_AGENT_COMPOSER_HEIGHT;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return DEFAULT_AGENT_COMPOSER_HEIGHT;
    return Math.min(MAX_AGENT_COMPOSER_HEIGHT, Math.max(MIN_AGENT_COMPOSER_HEIGHT, Math.round(parsed)));
  } catch {
    return DEFAULT_AGENT_COMPOSER_HEIGHT;
  }
}

function loadStoredBlackboardHeight(): number {
  if (typeof window === 'undefined') return DEFAULT_BLACKBOARD_HEIGHT;
  try {
    const raw = window.localStorage.getItem(AGENT_BLACKBOARD_HEIGHT_KEY);
    if (!raw) return DEFAULT_BLACKBOARD_HEIGHT;
    const parsed = Number(raw);
    return clampBlackboardHeight(parsed);
  } catch {
    return DEFAULT_BLACKBOARD_HEIGHT;
  }
}

function loadStoredRightPanelCollapsed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(AGENT_RIGHT_PANEL_COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

function loadStoredFontSize(storageKey: string, fallback: number): number {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return fallback;
    return clampFontSizePx(Number(raw), fallback);
  } catch {
    return fallback;
  }
}

function loadStoredVisualScalePct(): number {
  if (typeof window === 'undefined') return DEFAULT_VISUAL_SCALE_PCT;
  try {
    const raw = window.localStorage.getItem(AGENT_VISUAL_SCALE_PCT_KEY);
    if (!raw) return DEFAULT_VISUAL_SCALE_PCT;
    return clampVisualScalePct(Number(raw), DEFAULT_VISUAL_SCALE_PCT);
  } catch {
    return DEFAULT_VISUAL_SCALE_PCT;
  }
}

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
    id: 'evaluate-profile',
    title: '评估学习进度并写入长期记忆',
    subtitle: '综合章节进度、错题、公式与题库，生成跨会话持久化的已知/薄弱/未学学情画像',
    prompt:
      '请你调用 get_learning_overview、get_mistakes 和 get_weak_formulas 全面评估我当前的学习进度、已知/已掌握内容、薄弱点与尚未学习的知识点，然后调用 update_learner_memory 将评估结果写入我的长期学情画像记忆，并给出下一阶段学习建议。',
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
  {
    id: 'visual-aliasing-lab',
    title: 'U08 采样混叠与频谱交互实验',
    subtitle: '拖动采样率 fs 与带宽 B 实时观察频谱混叠折叠，或体验旋转指针合成余弦',
    prompt:
      '请调用 interactive_widget 为我展示 U08 采样率 fs 与频谱混叠的交互滑块实验，并解释为什么 fs < 2B 时低通滤波无法无失真恢复原信号。',
  },
  {
    id: 'python-verify-plot',
    title: 'Python 数值验算 + 频谱绘图',
    subtitle: '在浏览器沙箱中验算 log2、帕塞瓦尔等式与 FFT 离散谱并联动渲染针状图',
    prompt:
      '请调用 run_python 验算 log2(0.625)、H2(0.625) 与 8 点矩形脉冲的帕塞瓦尔时频能量守恒，并结合 render_plot 画出离散幅度谱针状图。',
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
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [copiedBlackboard, setCopiedBlackboard] = useState(false);
  const [blackboardCollapsed, setBlackboardCollapsed] = useState(false);
  const [blackboardHeight, setBlackboardHeight] = useState<number>(() =>
    loadStoredBlackboardHeight(),
  );
  const [isResizingBlackboard, setIsResizingBlackboard] = useState(false);
  const [rightPanelCollapsed, setRightPanelCollapsed] = useState<boolean>(() =>
    loadStoredRightPanelCollapsed(),
  );
  const [chatFontSize, setChatFontSize] = useState<number>(() =>
    loadStoredFontSize(AGENT_CHAT_FONT_SIZE_KEY, DEFAULT_AGENT_CHAT_FONT_SIZE),
  );
  const [blackboardFontSize, setBlackboardFontSize] = useState<number>(() =>
    loadStoredFontSize(AGENT_BLACKBOARD_FONT_SIZE_KEY, DEFAULT_BLACKBOARD_FONT_SIZE),
  );
  const [visualScalePct, setVisualScalePct] = useState<number>(() => loadStoredVisualScalePct());
  const [composerHeight, setComposerHeight] = useState<number>(() => loadStoredAgentComposerHeight());
  const [isResizingComposer, setIsResizingComposer] = useState(false);
  const [learnerProfile, setLearnerProfile] = useState<AgentLearnerProfile | null>(() =>
    loadLearnerProfile(),
  );
  const [runPhase, setRunPhase] = useState<string>('');
  const [isCompacting, setIsCompacting] = useState(false);
  const [compactNotice, setCompactNotice] = useState<string | null>(null);
  const [showArchivedMessages, setShowArchivedMessages] = useState(false);
  const [mobileMemoryOpen, setMobileMemoryOpen] = useState(false);
  const [dismissedLegacyBannerIds, setDismissedLegacyBannerIds] = useState<Record<string, boolean>>({});
  const [expandedTraces, setExpandedTraces] = useState<Record<string, boolean>>({});
  const [expandedThinking, setExpandedThinking] = useState<Record<string, boolean>>({});

  const abortRef = useRef<AbortController | null>(null);
  const workspacePaneRef = useRef<HTMLElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const composerInputRef = useRef<HTMLTextAreaElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastMissionNonceRef = useRef<number>(0);
  const latestProfileRef = useRef<AgentLearnerProfile | null>(learnerProfile);
  const latestBlackboardRef = useRef<AgentBlackboard | null>(null);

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
    latestProfileRef.current = learnerProfile;
    saveLearnerProfile(learnerProfile);
  }, [learnerProfile]);

  useEffect(() => {
    if (!activeSession && sessions.length > 0) {
      setActiveSessionId(sessions[0].id);
    }
  }, [activeSession, sessions]);

  useEffect(() => {
    latestBlackboardRef.current = activeSession?.blackboard ?? null;
  }, [activeSession?.blackboard]);

  const blackboardHistoryInfo = useMemo(
    () => (activeSession?.blackboard ? getBlackboardHistory(activeSession.blackboard) : null),
    [activeSession?.blackboard],
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(AGENT_COMPOSER_HEIGHT_KEY, String(composerHeight));
    } catch {
      // Ignore storage quota errors
    }
  }, [composerHeight]);

  useEffect(() => {
    try {
      window.localStorage.setItem(AGENT_BLACKBOARD_HEIGHT_KEY, String(blackboardHeight));
    } catch {
      // Ignore storage quota errors
    }
  }, [blackboardHeight]);

  useEffect(() => {
    try {
      window.localStorage.setItem(AGENT_RIGHT_PANEL_COLLAPSED_KEY, rightPanelCollapsed ? '1' : '0');
    } catch {
      // Ignore storage quota errors
    }
  }, [rightPanelCollapsed]);

  useEffect(() => {
    try {
      window.localStorage.setItem(AGENT_CHAT_FONT_SIZE_KEY, String(chatFontSize));
    } catch {
      // Ignore storage quota errors
    }
  }, [chatFontSize]);

  useEffect(() => {
    try {
      window.localStorage.setItem(AGENT_BLACKBOARD_FONT_SIZE_KEY, String(blackboardFontSize));
    } catch {
      // Ignore storage quota errors
    }
  }, [blackboardFontSize]);

  useEffect(() => {
    try {
      window.localStorage.setItem(AGENT_VISUAL_SCALE_PCT_KEY, String(visualScalePct));
    } catch {
      // Ignore storage quota errors
    }
  }, [visualScalePct]);

  // Global learning snapshot for tool context & right panel
  const formulaMastery = useMemo(() => loadFormulaMastery(), [learningState, nowMs]);
  const examRecords = useMemo(() => loadExamRecords(), [learningState, nowMs]);
  const teacherBankProgress = useMemo(() => loadTeacherBankProgress(), [learningState, nowMs]);

  const sessionImages = useMemo(
    () => (activeSession ? collectSessionImages(activeSession) : []),
    [activeSession],
  );
  const sessionImageUrlById = useMemo(() => {
    const map = new Map<string, string>();
    for (const img of sessionImages) {
      map.set(img.id, img.dataUrl);
    }
    return map;
  }, [sessionImages]);

  const toolContext = useMemo<AgentToolContext>(
    () => ({
      chapters,
      learningState,
      formulaMastery,
      examRecords,
      teacherBankProgress,
      learnerProfile,
      blackboard: activeSession?.blackboard ?? null,
      sessionImages,
      nowMs,
    }),
    [
      chapters,
      learningState,
      formulaMastery,
      examRecords,
      teacherBankProgress,
      learnerProfile,
      activeSession?.blackboard,
      sessionImages,
      nowMs,
    ],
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
    const { messagesToCompact } = getCompactionSlice(activeSession);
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
    options?: { preferLocal?: boolean },
  ): Promise<AgentSession> => {
    const { messagesToCompact, nextSummarizedThroughIndex } = getCompactionSlice(targetSession);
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
      const keptMsgs = compactedSession.messages.length - compactedSession.summarizedThroughIndex;
      setCompactNotice(
        `已将 ${messagesToCompact.length} 条历史对话压缩进长期记忆（v${nextSummary.version} · ${
          nextSummary.source === 'model' ? '模型总结' : '本地提炼'
        }），已按设定保留最近 ${Math.ceil(keptMsgs / 2)} 轮（${keptMsgs} 条）原文轨迹。`,
      );
      return compactedSession;
    } finally {
      setIsCompacting(false);
      setRunPhase('');
    }
  };

  const handleManualCompact = async () => {
    if (!activeSession || isRunning || isCompacting) return;
    await runMemoryCompaction(activeSession);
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

  const handleCopyRawReply = async (messageId: string, rawContent: string) => {
    const ok = await copyTextToClipboard(rawContent);
    if (!ok) return;
    setCopiedMessageId(messageId);
    window.setTimeout(() => {
      setCopiedMessageId((prev) => (prev === messageId ? null : prev));
    }, 2000);
  };

  const handleCopyBlackboard = async (rawContent: string) => {
    const ok = await copyTextToClipboard(rawContent);
    if (!ok) return;
    setCopiedBlackboard(true);
    window.setTimeout(() => setCopiedBlackboard(false), 2000);
  };

  const handleClearBlackboard = () => {
    if (!activeSession || isRunning) return;
    latestBlackboardRef.current = null;
    updateSessionById(activeSession.id, (prev) => ({
      ...prev,
      blackboard: null,
      updatedAt: Date.now(),
    }));
  };

  const handleComposerResizeStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startY = e.clientY;
    const startHeight = composerHeight;
    setIsResizingComposer(true);

    const handleMove = (moveEvent: PointerEvent) => {
      // Dragging UP increases composer height
      const delta = startY - moveEvent.clientY;
      const next = Math.min(
        MAX_AGENT_COMPOSER_HEIGHT,
        Math.max(MIN_AGENT_COMPOSER_HEIGHT, Math.round(startHeight + delta)),
      );
      setComposerHeight(next);
    };

    const handleUp = () => {
      setIsResizingComposer(false);
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const handleBlackboardResizeStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startY = e.clientY;
    const startHeight = blackboardHeight;
    setIsResizingBlackboard(true);

    const handleMove = (moveEvent: PointerEvent) => {
      // Dragging DOWN increases blackboard height
      const delta = moveEvent.clientY - startY;
      const workspaceHeight = workspacePaneRef.current?.clientHeight;
      setBlackboardHeight(clampBlackboardHeight(startHeight + delta, workspaceHeight));
    };

    const handleUp = () => {
      setIsResizingBlackboard(false);
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
  };

  const handleToggleBlackboardExpandedHeight = () => {
    const workspaceHeight = workspacePaneRef.current?.clientHeight;
    const maxHeight = clampBlackboardHeight(9999, workspaceHeight);
    setBlackboardHeight((prev) =>
      prev >= maxHeight - 24 ? DEFAULT_BLACKBOARD_HEIGHT : maxHeight,
    );
  };

  const handleStepBlackboardVersion = (delta: -1 | 1) => {
    if (!activeSession?.blackboard) return;
    setBlackboardCollapsed(false);
    updateSessionById(activeSession.id, (prev) => {
      if (!prev.blackboard) return prev;
      return {
        ...prev,
        blackboard: stepBlackboardVersion(prev.blackboard, delta),
        updatedAt: Date.now(),
      };
    });
  };

  const handleJumpLatestBlackboard = () => {
    if (!activeSession?.blackboard) return;
    const { snapshots } = getBlackboardHistory(activeSession.blackboard);
    setBlackboardCollapsed(false);
    updateSessionById(activeSession.id, (prev) => {
      if (!prev.blackboard) return prev;
      return {
        ...prev,
        blackboard: switchBlackboardVersion(prev.blackboard, snapshots.length - 1),
        updatedAt: Date.now(),
      };
    });
  };

  const handleTriggerProfileEvaluation = async () => {
    await sendUserMessage(
      '请你调用 get_learning_overview、get_mistakes 和 get_weak_formulas 全面评估我当前的学习进度、已知/已掌握内容、薄弱点与尚未学习的知识点，然后调用 update_learner_memory 将评估结果写入我的长期学情画像记忆，并给出下一阶段学习建议。',
    );
  };

  const handleSyncLegacySession = async () => {
    await sendUserMessage(
      '本历史对话已升级至最新版 AI 导师。请你回顾我们此前的全部对话内容，先调用 update_blackboard 把已经推导过的核心公式、已知条件与可复用结论精炼沉淀到顶部黑板，再结合我的全局进度调用 update_learner_memory 把本对话暴露的已知内容、薄弱点与未学点同步写入跨会话长期学情画像。',
    );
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
    const currentSessionImages = collectSessionImages(workingSession);

    // Branch A: Transparent Offline Local Tool-Chain Preview
    if (useOffline) {
      setRunPhase('Agent 正在调用本地工具执行检索与可视化...');
      const demo = runOfflineDemoAgentTurn(
        text,
        { ...toolContext, sessionImages: currentSessionImages },
        workingSession,
        {
          images: imgsToSend,
          attachments: filesToSend,
        },
      );
      if (demo.updatedLearnerProfile) {
        setLearnerProfile(demo.updatedLearnerProfile);
      }
      if (demo.blackboardUpdated) {
        latestBlackboardRef.current = demo.updatedBlackboard ?? null;
        if (demo.updatedBlackboard) {
          setBlackboardCollapsed(false);
        }
      }
      updateSessionById(sessionId, (prev) => ({
        ...prev,
        updatedAt: Date.now(),
        pendingCapabilitySync: false,
        blackboard: demo.blackboardUpdated ? (demo.updatedBlackboard ?? null) : prev.blackboard,
        messages: prev.messages.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,
                content: demo.content,
                toolTraces: demo.toolTraces,
                quiz: demo.quiz,
                plots: demo.plots,
                pythonRuns: demo.pythonRuns,
                diagrams: demo.diagrams,
                annotatedImages: demo.annotatedImages,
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
    latestBlackboardRef.current = workingSession.blackboard ?? null;

    const intraTurnMessages: ChatMessageInput[] = [];
    const accumulatedTraces: AgentToolTrace[] = [];
    const accumulatedPlots: AgentPlotPayload[] = [];
    const accumulatedPythonRuns: AgentPythonResult[] = [];
    const accumulatedDiagrams: AgentDiagramPayload[] = [];
    const accumulatedAnnotatedImages: AgentAnnotatedImagePayload[] = [];
    let accumulatedThinking = '';
    let latestQuiz: AgentQuizPayload | undefined;
    let finalCleanText = '';
    let retriedSimulatedTool = false;

    try {
      for (let round = 1; round <= MAX_TOOL_ROUNDS; round += 1) {
        setRunPhase(
          round === 1
            ? 'Agent 正在分析请求并规划工具调用...'
            : `Agent 正在基于工具返回结果继续推理（第 ${round} 步）...`,
        );

        sessionForPrompt.blackboard = latestBlackboardRef.current;
        const promptMessages = buildAgentModelMessages(
          sessionForPrompt,
          intraTurnMessages,
          latestProfileRef.current,
        );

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
                      plots: accumulatedPlots.length > 0 ? [...accumulatedPlots] : undefined,
                      pythonRuns:
                        accumulatedPythonRuns.length > 0 ? [...accumulatedPythonRuns] : undefined,
                      diagrams:
                        accumulatedDiagrams.length > 0 ? [...accumulatedDiagrams] : undefined,
                      annotatedImages:
                        accumulatedAnnotatedImages.length > 0
                          ? [...accumulatedAnnotatedImages]
                          : undefined,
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
          const simulatedTools = detectSimulatedToolCallLines(cleanText || streamRes.content);
          if (simulatedTools.length > 0 && !retriedSimulatedTool && round < MAX_TOOL_ROUNDS) {
            retriedSimulatedTool = true;
            setRunPhase(`检测到模型未发出真实工具调用（${simulatedTools.join('、')}），正在自动补发真实调用...`);
            intraTurnMessages.push({
              role: 'assistant',
              content: streamRes.content,
            });
            intraTurnMessages.push({
              role: 'user',
              content: `【系统拦截纠正】你刚才只在回复正文里手写了 "[工具 ${simulatedTools.join('/')} -> ...]" 纯文本，并没有发出真正的 <tool_call> 标签，因此黑板/工具完全没有实际更新！请立刻输出标准 <tool_call>{"name":"${simulatedTools[0]}","arguments":{...}}</tool_call> 完成真实更新，然后再给学生简洁回复，严禁再在正文中手写 "[工具 ...]"。`,
            });
            continue;
          }
          finalCleanText = stripSimulatedToolCallLines(cleanText || streamRes.content.trim());
          break;
        }

        // Execute all tool calls requested in this round
        const roundToolResults: string[] = [];
        let hasRetrievalTool = false;
        let hasWriteActionTool = false;

        const WRITE_ONLY_TOOLS = new Set([
          'create_practice_quiz',
          'update_learner_memory',
          'update_blackboard',
          'render_plot',
          'interactive_widget',
          'render_diagram',
          'annotate_image',
        ]);

        for (const call of toolCalls) {
          setRunPhase(
            call.name === 'run_python'
              ? 'Agent 正在浏览器 Python 沙箱中执行数值验算...'
              : `Agent 正在调用工具：${call.name}...`,
          );
          if (!WRITE_ONLY_TOOLS.has(call.name)) {
            hasRetrievalTool = true;
          } else {
            hasWriteActionTool = true;
          }
          const outcome = await executeAgentToolAsync(call, {
            ...toolContext,
            sessionImages: currentSessionImages,
            learnerProfile: latestProfileRef.current,
            blackboard: latestBlackboardRef.current,
          });
          accumulatedTraces.push(outcome.trace);
          if (outcome.emittedQuiz) {
            latestQuiz = outcome.emittedQuiz;
          }
          if (outcome.emittedPlot) {
            accumulatedPlots.push(outcome.emittedPlot);
          }
          if (outcome.emittedPythonRun) {
            accumulatedPythonRuns.push(outcome.emittedPythonRun);
          }
          if (outcome.emittedDiagram) {
            accumulatedDiagrams.push(outcome.emittedDiagram);
          }
          if (outcome.emittedAnnotatedImage) {
            accumulatedAnnotatedImages.push(outcome.emittedAnnotatedImage);
          }
          if (outcome.updatedLearnerProfile) {
            latestProfileRef.current = outcome.updatedLearnerProfile;
            setLearnerProfile(outcome.updatedLearnerProfile);
          }
          if (outcome.blackboardUpdated) {
            latestBlackboardRef.current = outcome.updatedBlackboard ?? null;
            if (outcome.updatedBlackboard) {
              setBlackboardCollapsed(false);
            }
            updateSessionById(sessionId, (prev) => ({
              ...prev,
              blackboard: outcome.updatedBlackboard ?? null,
              updatedAt: Date.now(),
            }));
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
                  plots: accumulatedPlots.length > 0 ? [...accumulatedPlots] : undefined,
                  pythonRuns:
                    accumulatedPythonRuns.length > 0 ? [...accumulatedPythonRuns] : undefined,
                  diagrams: accumulatedDiagrams.length > 0 ? [...accumulatedDiagrams] : undefined,
                  annotatedImages:
                    accumulatedAnnotatedImages.length > 0
                      ? [...accumulatedAnnotatedImages]
                      : undefined,
                  isStreaming: true,
                }
              : m,
          ),
        }));

        // If the model ONLY emitted write/visual tools and already wrote a clear reply, finish now
        const sanitizedCleanText = stripSimulatedToolCallLines(cleanText);
        if (!hasRetrievalTool && (latestQuiz || hasWriteActionTool) && sanitizedCleanText.length >= 16) {
          finalCleanText = sanitizedCleanText;
          break;
        }

        // Feed tool results back into the ReAct loop for the next reasoning step
        intraTurnMessages.push({
          role: 'assistant',
          content: streamRes.content,
        });
        intraTurnMessages.push({
          role: 'user',
          content: `${roundToolResults.join('\n\n')}\n\n请基于以上工具返回的真实数据继续教学。如果本轮是巩固测验（已调用 create_practice_quiz 或 pick_teacher_question），请用简洁中文引导作答且不要剧透答案；若学生正在首次学习某新知识点/新题型，请先给出带完整分步解答与最终标准答案的示范例题讲透。`,
        });

        if (round === MAX_TOOL_ROUNDS) {
          finalCleanText =
            cleanText ||
            (latestQuiz
              ? '我已结合你的全局学情生成了下方互动题，请直接尝试作答，随后发给我点评！'
              : accumulatedPlots.length > 0 ||
                  accumulatedDiagrams.length > 0 ||
                  accumulatedAnnotatedImages.length > 0
                ? '已为你生成下方可视化图示与批注，可直接在图上交互查看细节。'
                : '已完成工具检索与验算，请展开上方「Agent 工具执行轨迹」查看详情，或继续追问。');
        }
      }

      updateSessionById(sessionId, (prev) => ({
        ...prev,
        updatedAt: Date.now(),
        pendingCapabilitySync: false,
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
                plots: accumulatedPlots.length > 0 ? accumulatedPlots : undefined,
                pythonRuns: accumulatedPythonRuns.length > 0 ? accumulatedPythonRuns : undefined,
                diagrams: accumulatedDiagrams.length > 0 ? accumulatedDiagrams : undefined,
                annotatedImages:
                  accumulatedAnnotatedImages.length > 0 ? accumulatedAnnotatedImages : undefined,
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
                  : `无法连接当前配置的 AI 接口（${aiConfig.model} @ ${aiConfig.baseUrl}）：${errMsg}\n\n你可以在右上角检查「AI 接口配置」，或直接点击下方按钮切换为**本地离线演练模式**体验真实学情工具链、可视化绘图与数值验算。`,
                toolTraces: accumulatedTraces,
                quiz: latestQuiz,
                plots: accumulatedPlots.length > 0 ? accumulatedPlots : undefined,
                pythonRuns: accumulatedPythonRuns.length > 0 ? accumulatedPythonRuns : undefined,
                diagrams: accumulatedDiagrams.length > 0 ? accumulatedDiagrams : undefined,
                annotatedImages:
                  accumulatedAnnotatedImages.length > 0 ? accumulatedAnnotatedImages : undefined,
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
            {!isUser && !msg.isStreaming && msg.content.trim().length > 0 && (
              <button
                type="button"
                onClick={() => void handleCopyRawReply(msg.id, msg.content)}
                aria-label="复制模型回复原文"
                title="复制渲染前的原始 Markdown 与 LaTeX 源码"
                className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  copiedMessageId === msg.id
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'text-slate-500 hover:bg-slate-100 hover:text-sky-800'
                }`}
              >
                {copiedMessageId === msg.id ? (
                  <>
                    <Check className="h-3 w-3" />
                    <span>已复制原文</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    <span>复制原文</span>
                  </>
                )}
              </button>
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
        <div className="text-slate-900 leading-relaxed">
          {msg.content ? (
            <MarkdownMath content={msg.content} fontSizePx={chatFontSize} />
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

        {/* Rich Tool Outputs: Declarative Plots / Interactive Sliders, Python Sandbox, Mermaid Diagrams, Annotated Photos */}
        {!isUser && msg.pythonRuns && msg.pythonRuns.length > 0 && (
          <div className="space-y-2">
            {msg.pythonRuns.map((run) => (
              <AgentPythonCard key={run.id} initialRun={run} />
            ))}
          </div>
        )}

        {!isUser && msg.plots && msg.plots.length > 0 && (
          <div className="space-y-2">
            {msg.plots.map((plot) => (
              <AgentPlotCard
                key={plot.id}
                payload={plot}
                scalePct={visualScalePct}
                onScaleChange={setVisualScalePct}
              />
            ))}
          </div>
        )}

        {!isUser && msg.diagrams && msg.diagrams.length > 0 && (
          <div className="space-y-2">
            {msg.diagrams.map((diagram) => (
              <AgentDiagramCard
                key={diagram.id}
                payload={diagram}
                scalePct={visualScalePct}
                onScaleChange={setVisualScalePct}
              />
            ))}
          </div>
        )}

        {!isUser && msg.annotatedImages && msg.annotatedImages.length > 0 && (
          <div className="space-y-2">
            {msg.annotatedImages.map((ann) => (
              <AgentAnnotatedImageCard
                key={ann.id}
                payload={ann}
                resolvedImageDataUrl={sessionImageUrlById.get(ann.imageId) || ann.imageDataUrl}
                scalePct={visualScalePct}
                onScaleChange={setVisualScalePct}
              />
            ))}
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
    <main className="mx-auto max-w-[1520px] px-4 sm:px-6 py-4 space-y-3">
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

          {/* AI Tutor Chat Font Size Control */}
          <div
            data-testid="agent-chat-font-control"
            className="inline-flex items-center rounded-md border border-slate-300 bg-white divide-x divide-slate-200 text-xs"
            title="调整 AI 导师对话与输入区字号（双击字号恢复默认）"
          >
            <button
              type="button"
              data-testid="agent-chat-font-dec"
              aria-label="减小 AI 导师对话字号"
              disabled={chatFontSize <= MIN_TUTOR_FONT_SIZE}
              onClick={() =>
                setChatFontSize((s) => clampFontSizePx(s - 1, DEFAULT_AGENT_CHAT_FONT_SIZE))
              }
              className="px-2 py-1.5 font-semibold text-slate-700 hover:bg-sky-50 hover:text-sky-800 disabled:opacity-35 disabled:hover:bg-transparent disabled:cursor-not-allowed cursor-pointer"
            >
              A-
            </button>
            <button
              type="button"
              data-testid="agent-chat-font-value"
              onDoubleClick={() => setChatFontSize(DEFAULT_AGENT_CHAT_FONT_SIZE)}
              title="当前对话字号（双击恢复默认 15px）"
              className="px-2 py-1.5 font-mono text-[11px] text-slate-600 tabular-nums hover:text-sky-800 cursor-pointer"
            >
              {chatFontSize}px
            </button>
            <button
              type="button"
              data-testid="agent-chat-font-inc"
              aria-label="增大 AI 导师对话字号"
              disabled={chatFontSize >= MAX_TUTOR_FONT_SIZE}
              onClick={() =>
                setChatFontSize((s) => clampFontSizePx(s + 1, DEFAULT_AGENT_CHAT_FONT_SIZE))
              }
              className="px-2 py-1.5 font-semibold text-slate-700 hover:bg-sky-50 hover:text-sky-800 disabled:opacity-35 disabled:hover:bg-transparent disabled:cursor-not-allowed cursor-pointer"
            >
              A+
            </button>
          </div>

          {/* AI Tutor Chart & Diagram Size Control */}
          <div
            data-testid="agent-visual-scale-control"
            className="inline-flex items-center rounded-md border border-slate-300 bg-white divide-x divide-slate-200 text-xs"
            title="调整函数图、结构图与批注图显示尺寸（双击恢复 100%）"
          >
            <button
              type="button"
              data-testid="agent-visual-scale-dec"
              aria-label="缩小图表尺寸"
              disabled={visualScalePct <= MIN_VISUAL_SCALE_PCT}
              onClick={() =>
                setVisualScalePct((s) => clampVisualScalePct(s - VISUAL_SCALE_STEP_PCT))
              }
              className="px-2 py-1.5 font-semibold text-slate-700 hover:bg-sky-50 hover:text-sky-800 disabled:opacity-35 disabled:hover:bg-transparent disabled:cursor-not-allowed cursor-pointer"
            >
              图-
            </button>
            <button
              type="button"
              data-testid="agent-visual-scale-value"
              onDoubleClick={() => setVisualScalePct(DEFAULT_VISUAL_SCALE_PCT)}
              title="当前图表缩放比例（双击恢复默认 100%）"
              className="px-2 py-1.5 font-mono text-[11px] text-slate-600 tabular-nums hover:text-sky-800 cursor-pointer"
            >
              {visualScalePct}%
            </button>
            <button
              type="button"
              data-testid="agent-visual-scale-inc"
              aria-label="放大图表尺寸"
              disabled={visualScalePct >= MAX_VISUAL_SCALE_PCT}
              onClick={() =>
                setVisualScalePct((s) => clampVisualScalePct(s + VISUAL_SCALE_STEP_PCT))
              }
              className="px-2 py-1.5 font-semibold text-slate-700 hover:bg-sky-50 hover:text-sky-800 disabled:opacity-35 disabled:hover:bg-transparent disabled:cursor-not-allowed cursor-pointer"
            >
              图+
            </button>
          </div>

          {/* Desktop Right Sidebar Collapse Toggle */}
          <button
            type="button"
            onClick={() => setRightPanelCollapsed((v) => !v)}
            aria-pressed={rightPanelCollapsed}
            title={rightPanelCollapsed ? '展开右侧学情画像与记忆压缩栏' : '收起右侧栏以获得更宽的问答与黑板空间'}
            className={`hidden lg:inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              rightPanelCollapsed
                ? 'border-sky-300 bg-sky-50/80 text-sky-800 hover:bg-sky-100/80'
                : 'border-slate-300 bg-white text-slate-700 hover:border-sky-500 hover:text-sky-800'
            }`}
          >
            {rightPanelCollapsed ? (
              <>
                <PanelRightOpen className="h-3.5 w-3.5" />
                <span>展开右侧栏</span>
              </>
            ) : (
              <>
                <PanelRightClose className="h-3.5 w-3.5" />
                <span>收起右侧栏</span>
              </>
            )}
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
            learnerProfile={learnerProfile}
            budget={budget}
            autoCompact={activeSession.autoCompact}
            isCompacting={isCompacting}
            isRunning={isRunning}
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
            onEvaluateLearnerProfile={() => {
              setMobileMemoryOpen(false);
              void handleTriggerProfileEvaluation();
            }}
            onUpdateLearnerProfile={(next) => setLearnerProfile(next)}
            onClearLearnerProfile={() => setLearnerProfile(null)}
            onQuickPrompt={(p) => {
              setMobileMemoryOpen(false);
              void sendUserMessage(p);
            }}
          />
        </div>
      )}

      {/* Main Desktop Grid (Full-Width when Right Panel Collapsed) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left/Main Teaching Thread (Full viewport height when scrolled into view) */}
        <section
          ref={workspacePaneRef}
          data-testid="agent-workspace-pane"
          className={`${
            rightPanelCollapsed ? 'lg:col-span-12' : 'lg:col-span-8'
          } flex flex-col rounded-lg border border-slate-200 bg-white overflow-hidden lg:h-[calc(100vh-4.75rem)] lg:min-h-[580px] lg:sticky lg:top-[4.25rem]`}
        >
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

          {/* Legacy Conversation Upgraded Notice Banner */}
          {activeSession.pendingCapabilitySync && !dismissedLegacyBannerIds[activeSession.id] && (
            <div
              data-testid="agent-legacy-upgrade-banner"
              className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-200 bg-sky-50/80 px-4 py-2 text-xs text-sky-950 shrink-0"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="h-3.5 w-3.5 text-sky-700 shrink-0" />
                <span className="leading-snug">
                  <strong>此历史对话已自动升级至最新版 AI 导师</strong>：续聊时将自动启用 AI 黑板、长期学情画像、声明式科学绘图、Python 数值验算、Mermaid 结构图与手写图框选批注。
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isRunning}
                  onClick={() => void handleSyncLegacySession()}
                  className="rounded border border-sky-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-sky-800 hover:bg-sky-100 disabled:opacity-40 cursor-pointer"
                >
                  一键沉淀到黑板与长期记忆
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDismissedLegacyBannerIds((prev) => ({
                      ...prev,
                      [activeSession.id]: true,
                    }))
                  }
                  className="text-[11px] font-medium text-sky-700 hover:underline cursor-pointer"
                >
                  知道了
                </button>
              </div>
            </div>
          )}

          {/* Collapsible Sticky AI Tutor Blackboard (Pinned Key Conclusions & Formulas) */}
          <div
            data-testid="agent-blackboard"
            className="shrink-0 border-b border-slate-200 bg-slate-50/90"
          >
            {activeSession.blackboard && activeSession.blackboard.content.trim() ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2">
                  <button
                    type="button"
                    data-testid="agent-blackboard-toggle"
                    aria-expanded={!blackboardCollapsed}
                    onClick={() => setBlackboardCollapsed((v) => !v)}
                    className="flex items-center gap-2 min-w-0 text-left cursor-pointer group"
                  >
                    <Presentation className="h-3.5 w-3.5 text-sky-700 shrink-0" />
                    <span className="text-xs font-bold text-slate-900 truncate group-hover:text-sky-800">
                      AI 导师黑板 · {activeSession.blackboard.title}
                    </span>
                    <span className="font-mono text-[10px] text-slate-500 shrink-0">
                      v{activeSession.blackboard.version}
                    </span>
                    {blackboardHistoryInfo &&
                      blackboardHistoryInfo.snapshots.length > 1 &&
                      blackboardHistoryInfo.activeIndex <
                        blackboardHistoryInfo.snapshots.length - 1 && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900 shrink-0">
                          历史版
                        </span>
                      )}
                    {blackboardCollapsed ? (
                      <ChevronDown className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                    ) : (
                      <ChevronUp className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                    )}
                  </button>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {blackboardHistoryInfo && blackboardHistoryInfo.snapshots.length > 1 && (
                      <div
                        data-testid="agent-blackboard-version-nav"
                        className="inline-flex items-center rounded border border-slate-200 bg-white divide-x divide-slate-200 text-[11px]"
                      >
                        <button
                          type="button"
                          data-testid="agent-blackboard-prev"
                          aria-label="切换上一版板书"
                          title="查看上一版板书"
                          disabled={blackboardHistoryInfo.activeIndex <= 0}
                          onClick={() => handleStepBlackboardVersion(-1)}
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 font-medium text-slate-700 hover:bg-sky-50 hover:text-sky-800 disabled:opacity-35 disabled:hover:bg-transparent disabled:cursor-not-allowed cursor-pointer"
                        >
                          <ChevronLeft className="h-3 w-3" />
                          <span>上一版</span>
                        </button>
                        <span
                          data-testid="agent-blackboard-version-counter"
                          className="px-1.5 py-0.5 font-mono text-[10px] text-slate-500 tabular-nums"
                        >
                          {blackboardHistoryInfo.activeIndex + 1}/
                          {blackboardHistoryInfo.snapshots.length}
                        </span>
                        <button
                          type="button"
                          data-testid="agent-blackboard-next"
                          aria-label="切换下一版板书"
                          title="查看下一版板书"
                          disabled={
                            blackboardHistoryInfo.activeIndex >=
                            blackboardHistoryInfo.snapshots.length - 1
                          }
                          onClick={() => handleStepBlackboardVersion(1)}
                          className="inline-flex items-center gap-0.5 px-1.5 py-0.5 font-medium text-slate-700 hover:bg-sky-50 hover:text-sky-800 disabled:opacity-35 disabled:hover:bg-transparent disabled:cursor-not-allowed cursor-pointer"
                        >
                          <span>下一版</span>
                          <ChevronRight className="h-3 w-3" />
                        </button>
                        {blackboardHistoryInfo.activeIndex <
                          blackboardHistoryInfo.snapshots.length - 1 && (
                          <button
                            type="button"
                            data-testid="agent-blackboard-latest"
                            onClick={handleJumpLatestBlackboard}
                            title="回到最新版板书"
                            className="px-1.5 py-0.5 font-semibold text-sky-700 hover:bg-sky-50 cursor-pointer"
                          >
                            回最新
                          </button>
                        )}
                      </div>
                    )}
                    {!blackboardCollapsed && (
                      <div
                        data-testid="agent-blackboard-font-control"
                        className="inline-flex items-center rounded border border-slate-200 bg-white divide-x divide-slate-200 text-[11px]"
                        title="调整黑板字号（双击字号恢复默认）"
                      >
                        <button
                          type="button"
                          data-testid="agent-blackboard-font-dec"
                          aria-label="减小黑板字号"
                          disabled={blackboardFontSize <= MIN_TUTOR_FONT_SIZE}
                          onClick={() =>
                            setBlackboardFontSize((s) =>
                              clampFontSizePx(s - 1, DEFAULT_BLACKBOARD_FONT_SIZE),
                            )
                          }
                          className="px-1.5 py-0.5 font-semibold text-slate-600 hover:bg-sky-50 hover:text-sky-800 disabled:opacity-35 disabled:hover:bg-transparent disabled:cursor-not-allowed cursor-pointer"
                        >
                          A-
                        </button>
                        <button
                          type="button"
                          data-testid="agent-blackboard-font-value"
                          onDoubleClick={() => setBlackboardFontSize(DEFAULT_BLACKBOARD_FONT_SIZE)}
                          title="当前黑板字号（双击恢复默认 13px）"
                          className="px-1.5 py-0.5 font-mono text-[10px] text-slate-500 tabular-nums hover:text-sky-800 cursor-pointer"
                        >
                          {blackboardFontSize}
                        </button>
                        <button
                          type="button"
                          data-testid="agent-blackboard-font-inc"
                          aria-label="增大黑板字号"
                          disabled={blackboardFontSize >= MAX_TUTOR_FONT_SIZE}
                          onClick={() =>
                            setBlackboardFontSize((s) =>
                              clampFontSizePx(s + 1, DEFAULT_BLACKBOARD_FONT_SIZE),
                            )
                          }
                          className="px-1.5 py-0.5 font-semibold text-slate-600 hover:bg-sky-50 hover:text-sky-800 disabled:opacity-35 disabled:hover:bg-transparent disabled:cursor-not-allowed cursor-pointer"
                        >
                          A+
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCopyBlackboard(activeSession.blackboard!.content)}
                      aria-label="复制黑板原文"
                      title="复制黑板上的原始 Markdown 与 LaTeX"
                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                        copiedBlackboard
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-sky-400 hover:text-sky-800'
                      }`}
                    >
                      {copiedBlackboard ? (
                        <>
                          <Check className="h-3 w-3" />
                          <span>已复制</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>复制</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={isRunning}
                      onClick={handleClearBlackboard}
                      aria-label="清空 AI 导师黑板"
                      title="清空本会话黑板内容"
                      className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-500 hover:border-rose-300 hover:text-rose-700 disabled:opacity-40 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>清空</span>
                    </button>
                    {!blackboardCollapsed && (
                      <button
                        type="button"
                        data-testid="agent-blackboard-expand-height"
                        onClick={handleToggleBlackboardExpandedHeight}
                        title="一键放大或恢复黑板高度（也可拖拽黑板底边自由调节）"
                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:border-sky-400 hover:text-sky-800 cursor-pointer"
                      >
                        {blackboardHeight >=
                        clampBlackboardHeight(9999, workspacePaneRef.current?.clientHeight) - 24 ? (
                          <>
                            <Minimize2 className="h-3 w-3" />
                            <span>还原高度</span>
                          </>
                        ) : (
                          <>
                            <Maximize2 className="h-3 w-3" />
                            <span>拉高黑板</span>
                          </>
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setBlackboardCollapsed((v) => !v)}
                      className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-sky-700 hover:border-sky-400 cursor-pointer"
                    >
                      {blackboardCollapsed ? '展开黑板' : '折叠黑板'}
                    </button>
                    <button
                      type="button"
                      data-testid="agent-right-panel-toggle"
                      aria-pressed={rightPanelCollapsed}
                      onClick={() => setRightPanelCollapsed((v) => !v)}
                      title={rightPanelCollapsed ? '展开右侧学情画像与记忆压缩栏' : '收起右侧栏以获得更宽视野'}
                      className={`hidden lg:inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                        rightPanelCollapsed
                          ? 'border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-sky-400 hover:text-sky-800'
                      }`}
                    >
                      {rightPanelCollapsed ? (
                        <>
                          <PanelRightOpen className="h-3 w-3" />
                          <span>展开右侧</span>
                        </>
                      ) : (
                        <>
                          <PanelRightClose className="h-3 w-3" />
                          <span>收起右侧</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {!blackboardCollapsed && (
                  <>
                    <div
                      data-testid="agent-blackboard-body"
                      style={{ height: `${blackboardHeight}px` }}
                      className="border-t border-slate-200/80 bg-white px-4 py-2.5 overflow-y-auto text-slate-800"
                    >
                      <MarkdownMath
                        content={activeSession.blackboard.content}
                        compact
                        fontSizePx={blackboardFontSize}
                      />
                    </div>
                    <div
                      role="separator"
                      aria-orientation="horizontal"
                      aria-label="上下拖拽调整 AI 导师黑板高度"
                      aria-valuemin={MIN_BLACKBOARD_HEIGHT}
                      aria-valuemax={clampBlackboardHeight(
                        9999,
                        workspacePaneRef.current?.clientHeight,
                      )}
                      aria-valuenow={blackboardHeight}
                      data-testid="agent-blackboard-resize-handle"
                      onPointerDown={handleBlackboardResizeStart}
                      onDoubleClick={() => setBlackboardHeight(DEFAULT_BLACKBOARD_HEIGHT)}
                      title="按住上下拖拽调整黑板高度（双击恢复默认）"
                      className="group flex h-3 cursor-row-resize items-center justify-center border-t border-slate-100 bg-slate-50/90 hover:bg-sky-50/70 select-none touch-none transition-colors"
                    >
                      <span
                        className={`h-1 w-14 rounded-full transition-colors ${
                          isResizingBlackboard
                            ? 'bg-sky-600'
                            : 'bg-slate-300 group-hover:bg-sky-500'
                        }`}
                      />
                    </div>
                  </>
                )}
              </>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-[11px] text-slate-500">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Presentation className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">
                    <strong className="font-semibold text-slate-700">AI 导师黑板</strong> · 暂无板书（逐题解答时导师可将关键公式与已知结论固定在这里随时复用）
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={isRunning}
                    onClick={() =>
                      void sendUserMessage(
                        '请调用 update_blackboard 工具，把当前最核心的公式、关键结论与易错条件整理写到黑板上，方便我逐题解答时随时对照复用。',
                      )
                    }
                    className="font-semibold text-sky-700 hover:underline disabled:opacity-40 cursor-pointer"
                  >
                    让导师记下关键结论
                  </button>
                  <button
                    type="button"
                    data-testid="agent-right-panel-toggle"
                    aria-pressed={rightPanelCollapsed}
                    onClick={() => setRightPanelCollapsed((v) => !v)}
                    title={rightPanelCollapsed ? '展开右侧学情画像与记忆压缩栏' : '收起右侧栏以获得更宽视野'}
                    className={`hidden lg:inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                      rightPanelCollapsed
                        ? 'border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-sky-400 hover:text-sky-800'
                    }`}
                  >
                    {rightPanelCollapsed ? (
                      <>
                        <PanelRightOpen className="h-3 w-3" />
                        <span>展开右侧</span>
                      </>
                    ) : (
                      <>
                        <PanelRightClose className="h-3 w-3" />
                        <span>收起右侧</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Conversation Timeline */}
          <div className="flex-1 min-h-[120px] max-h-[62vh] lg:max-h-none p-4 sm:p-5 space-y-4 overflow-y-auto bg-slate-50/40">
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
            className={`relative shrink-0 border-t border-slate-200 bg-white px-3 pb-3 pt-1.5 space-y-2 transition-colors ${
              isDraggingFiles ? 'bg-sky-50/70 ring-2 ring-inset ring-sky-400' : ''
            }`}
          >
            {/* Top Vertical Drag-Resize Handle for Composer Height */}
            <div
              role="separator"
              aria-orientation="horizontal"
              aria-label="上下拖拽调整 AI 导师输入框高度"
              aria-valuemin={MIN_AGENT_COMPOSER_HEIGHT}
              aria-valuemax={MAX_AGENT_COMPOSER_HEIGHT}
              aria-valuenow={composerHeight}
              data-testid="agent-composer-resize-handle"
              onPointerDown={handleComposerResizeStart}
              onDoubleClick={() => setComposerHeight(DEFAULT_AGENT_COMPOSER_HEIGHT)}
              title="按住上下拖拽调整输入框高度（双击恢复默认高度）"
              className="group -mx-3 -mt-1.5 flex h-3.5 cursor-row-resize items-center justify-center select-none touch-none"
            >
              <span
                className={`h-1 w-12 rounded-full transition-colors ${
                  isResizingComposer
                    ? 'bg-sky-600'
                    : 'bg-slate-200 group-hover:bg-sky-400'
                }`}
              />
            </div>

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
                <MarkdownMath content={input} compact fontSizePx={chatFontSize} />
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

                <button
                  type="button"
                  onClick={() =>
                    setComposerHeight((h) =>
                      h >= EXPANDED_AGENT_COMPOSER_HEIGHT - 16
                        ? DEFAULT_AGENT_COMPOSER_HEIGHT
                        : EXPANDED_AGENT_COMPOSER_HEIGHT,
                    )
                  }
                  aria-label="切换 AI 导师输入框高度"
                  title="一键拉高或恢复输入框高度（也可直接上下拖拽顶部边框）"
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-sky-400 hover:bg-sky-50/60 hover:text-sky-800 transition-colors cursor-pointer"
                >
                  {composerHeight >= EXPANDED_AGENT_COMPOSER_HEIGHT - 16 ? (
                    <>
                      <Minimize2 className="h-3.5 w-3.5 text-sky-700" />
                      <span>收起高度</span>
                    </>
                  ) : (
                    <>
                      <Maximize2 className="h-3.5 w-3.5 text-sky-700" />
                      <span>拉高输入框</span>
                    </>
                  )}
                </button>
              </div>

              <span className="text-[11px] text-slate-400">
                支持 Ctrl+V 贴图、拖拽 PDF/笔记、$LaTeX$ 公式 · 可上下拖拽调高输入框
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
                  style={{ height: `${composerHeight}px`, fontSize: `${chatFontSize}px` }}
                  placeholder={
                    editingMessageId
                      ? '修改你的提问内容后按 Enter 重新发送（Shift+Enter 换行，Esc 取消修改）...'
                      : '告诉 AI 导师你想练哪章、排查哪道错题，或直接输入 $LaTeX$ 公式 / 粘贴手写推导图（Enter 发送，Shift+Enter 换行）...'
                  }
                  className={`w-full rounded-md border px-3 py-2 leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none resize-y ${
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
              <div className="flex flex-wrap items-center gap-3">
                <div
                  data-testid="agent-chat-font-inline"
                  className="inline-flex items-center rounded border border-slate-200 bg-slate-50/70 divide-x divide-slate-200 text-[11px]"
                  title="调整对话区字号（双击恢复默认）"
                >
                  <button
                    type="button"
                    aria-label="减小对话区字号"
                    disabled={chatFontSize <= MIN_TUTOR_FONT_SIZE}
                    onClick={() =>
                      setChatFontSize((s) => clampFontSizePx(s - 1, DEFAULT_AGENT_CHAT_FONT_SIZE))
                    }
                    className="px-1.5 py-0.5 font-semibold text-slate-600 hover:bg-sky-50 hover:text-sky-800 disabled:opacity-35 cursor-pointer"
                  >
                    A-
                  </button>
                  <button
                    type="button"
                    onDoubleClick={() => setChatFontSize(DEFAULT_AGENT_CHAT_FONT_SIZE)}
                    title="对话字号（双击恢复 15px）"
                    className="px-1.5 py-0.5 font-mono text-[10px] text-slate-500 tabular-nums cursor-pointer"
                  >
                    字号 {chatFontSize}
                  </button>
                  <button
                    type="button"
                    aria-label="增大对话区字号"
                    disabled={chatFontSize >= MAX_TUTOR_FONT_SIZE}
                    onClick={() =>
                      setChatFontSize((s) => clampFontSizePx(s + 1, DEFAULT_AGENT_CHAT_FONT_SIZE))
                    }
                    className="px-1.5 py-0.5 font-semibold text-slate-600 hover:bg-sky-50 hover:text-sky-800 disabled:opacity-35 cursor-pointer"
                  >
                    A+
                  </button>
                </div>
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

        {/* Right Sticky Memory & Context Compression Column (4 cols on desktop, collapsible) */}
        {!rightPanelCollapsed && (
          <div
            data-testid="agent-right-panel"
            className="hidden lg:block lg:col-span-4 lg:sticky lg:top-[4.25rem]"
          >
            <AgentMemoryPanel
              memorySummary={activeSession.memorySummary}
              learnerProfile={learnerProfile}
              budget={budget}
              autoCompact={activeSession.autoCompact}
              isCompacting={isCompacting}
              isRunning={isRunning}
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
              onEvaluateLearnerProfile={() => void handleTriggerProfileEvaluation()}
              onUpdateLearnerProfile={(next) => setLearnerProfile(next)}
              onClearLearnerProfile={() => setLearnerProfile(null)}
              onQuickPrompt={(p) => void sendUserMessage(p)}
            />
          </div>
        )}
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
