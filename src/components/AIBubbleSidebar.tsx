import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUpRight,
  Bot,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  FolderOpen,
  History,
  ImagePlus,
  Link2,
  Maximize2,
  MessageSquarePlus,
  Minimize2,
  Pencil,
  RotateCcw,
  Send,
  Settings2,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AIChatSession,
  AIConfig,
  AIMessage,
  AIStyleId,
  Chapter,
  ImageAttachment,
  ThinkingEffort,
} from '../types/learning';
import {
  AI_STYLES,
  buildThinkingDemoMessage,
  getStyleMeta,
  getThinkingEffortMeta,
  isAIConfigReady,
  streamAIChat,
  THINKING_EFFORT_OPTIONS,
} from '../utils/aiClient';
import {
  DEFAULT_CHAT_UNIT_META,
  deleteChatSession,
  formatShortTimestamp,
  getLatestSessionForUnit,
  groupSessionsByChapter,
  updateSessionMessages,
  type ChatUnitMeta,
} from '../utils/chatHistory';
import {
  extractClipboardImageFiles,
  MAX_IMAGE_ATTACHMENTS,
  processImageFiles,
} from '../utils/imageInput';
import { loadAIChatSessions, saveAIChatSessions } from '../utils/storage';
import {
  DEFAULT_AI_SIDEBAR_WIDTH,
  getMaxAISidebarWidth,
  MIN_AI_SIDEBAR_WIDTH,
} from '../utils/workspaceLayout';
import {
  computeNextAutoScrollLock,
  shouldDetachAutoScrollOnWheel,
} from '../utils/chatScroll';
import {
  findLastEditableUserMessageIndex,
  rewindMessagesBeforeUserTurn,
} from '../utils/chatMessageEdit';
import { copyTextToClipboard } from '../utils/clipboard';
import { MarkdownMath } from './MarkdownMath';

export interface ActiveAIContext {
  chapterId: string;
  chapterCode: string;
  unitId: string;
  unitTitle: string;
  label: string;
  content: string;
}

interface AIBubbleSidebarProps {
  open: boolean;
  onToggle: (open: boolean) => void;
  aiConfig: AIConfig;
  onChangeThinkingEffort: (effort: ThinkingEffort) => void;
  onOpenConfig: () => void;
  activeContext: ActiveAIContext | null;
  chapters: Chapter[];
  onJumpToUnit?: (chapterId: string, unitId: string) => void;
  pendingPrompt: { prompt: string; contextLabel?: string; nonce: number } | null;
  width: number;
  viewportWidth: number;
  isDesktopSplit: boolean;
  isResizing: boolean;
  onResizeWidth: (nextWidth: number) => void;
  onResetWidth: () => void;
  onResizingChange: (dragging: boolean) => void;
}

const QUICK_PROMPTS = [
  { label: '一句话直觉重讲', text: '请用最通俗的物理或生活直觉，三句话内讲透当前知识点的核心本质，并点出最容易考的陷阱。' },
  { label: '费曼连环追问', text: '请扮演严厉的费曼导师，针对当前知识点向我提出 2 个直击认知边界的反问，不要先给答案。' },
  { label: '关键公式逐步推', text: '请用严谨的 LaTeX 一步步推导当前知识点的核心定理，标明每一步使用的不等式或前提条件。' },
  { label: '出一道边界变式题', text: '请围绕当前知识点的易错边界，为我现编 1 道中文检验题（先只出题，等我作答后再给解析）。' },
];

const SIDEBAR_COMPOSER_HEIGHT_KEY = 'infosci_sidebar_composer_height_v1';
const MIN_SIDEBAR_COMPOSER_HEIGHT = 56;
const MAX_SIDEBAR_COMPOSER_HEIGHT = 280;
const DEFAULT_SIDEBAR_COMPOSER_HEIGHT = 68;
const EXPANDED_SIDEBAR_COMPOSER_HEIGHT = 180;

function loadStoredSidebarComposerHeight(): number {
  if (typeof window === 'undefined') return DEFAULT_SIDEBAR_COMPOSER_HEIGHT;
  try {
    const raw = window.localStorage.getItem(SIDEBAR_COMPOSER_HEIGHT_KEY);
    if (!raw) return DEFAULT_SIDEBAR_COMPOSER_HEIGHT;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return DEFAULT_SIDEBAR_COMPOSER_HEIGHT;
    return Math.min(
      MAX_SIDEBAR_COMPOSER_HEIGHT,
      Math.max(MIN_SIDEBAR_COMPOSER_HEIGHT, Math.round(parsed)),
    );
  } catch {
    return DEFAULT_SIDEBAR_COMPOSER_HEIGHT;
  }
}

/**
 * Paper-Workbench inspired Floating AI Bubble + Collapsible Right-Hand AI Sidebar.
 * Features:
 * - Locally persisted conversation history grouped by chapter/unit (localStorage)
 * - Expandable Thinking / Reasoning accordion (<think> / reasoning_content)
 * - Multimodal image input (upload, Ctrl+V paste, drag-drop)
 * - 4 selectable pedagogical styles + context attachment toggle
 * - 100% client-side browser-originated requests (with optional same-origin proxy fallback)
 */
export const AIBubbleSidebar: React.FC<AIBubbleSidebarProps> = ({
  open,
  onToggle,
  aiConfig,
  onChangeThinkingEffort,
  onOpenConfig,
  activeContext,
  chapters,
  onJumpToUnit,
  pendingPrompt,
  width,
  viewportWidth,
  isDesktopSplit,
  isResizing,
  onResizeWidth,
  onResetWidth,
  onResizingChange,
}) => {
  const currentUnitMeta: ChatUnitMeta = useMemo(
    () =>
      activeContext
        ? {
            chapterId: activeContext.chapterId,
            chapterCode: activeContext.chapterCode,
            unitId: activeContext.unitId,
            unitTitle: activeContext.unitTitle,
          }
        : DEFAULT_CHAT_UNIT_META,
    [activeContext],
  );

  const [styleId, setStyleId] = useState<AIStyleId>('pragmatic');
  const [attachContext, setAttachContext] = useState(true);
  const [sessions, setSessions] = useState<AIChatSession[]>(() => loadAIChatSessions());
  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => {
    const initial = loadAIChatSessions();
    if (!activeContext) return initial[0]?.id ?? null;
    return getLatestSessionForUnit(initial, activeContext.chapterId, activeContext.unitId)?.id ?? null;
  });
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyScope, setHistoryScope] = useState<'all' | 'current'>('all');
  const [collapsedChapterIds, setCollapsedChapterIds] = useState<Record<string, boolean>>({});

  const [input, setInput] = useState('');
  const [attachedImages, setAttachedImages] = useState<ImageAttachment[]>([]);
  const [imageWarning, setImageWarning] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [composerHeight, setComposerHeight] = useState<number>(() =>
    loadStoredSidebarComposerHeight(),
  );
  const [isResizingComposer, setIsResizingComposer] = useState(false);
  const [expandedThinkingIds, setExpandedThinkingIds] = useState<Record<string, boolean>>({});
  const [showJumpToBottom, setShowJumpToBottom] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_COMPOSER_HEIGHT_KEY, String(composerHeight));
    } catch {
      // Ignore storage quota errors
    }
  }, [composerHeight]);

  const handleComposerResizeStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startY = e.clientY;
    const startHeight = composerHeight;
    setIsResizingComposer(true);

    const handleMove = (moveEvent: PointerEvent) => {
      const delta = startY - moveEvent.clientY;
      const next = Math.min(
        MAX_SIDEBAR_COMPOSER_HEIGHT,
        Math.max(MIN_SIDEBAR_COMPOSER_HEIGHT, Math.round(startHeight + delta)),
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

  const abortRef = useRef<AbortController | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const composerInputRef = useRef<HTMLTextAreaElement | null>(null);
  const autoScrollLockedRef = useRef<boolean>(true);
  const programmaticScrollRef = useRef<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastNonceRef = useRef<number>(0);
  const prevUnitKeyRef = useRef<string>(`${currentUnitMeta.chapterId}:${currentUnitMeta.unitId}`);

  const activeSession = useMemo(
    () => (activeSessionId ? sessions.find((s) => s.id === activeSessionId) ?? null : null),
    [sessions, activeSessionId],
  );

  const messages = useMemo(() => activeSession?.messages ?? [], [activeSession]);

  const lastEditableUserIndex = useMemo(
    () => findLastEditableUserMessageIndex(messages, 0),
    [messages],
  );
  const lastEditableUserMessage =
    lastEditableUserIndex >= 0 ? messages[lastEditableUserIndex] : null;

  const savedSessions = useMemo(
    () => sessions.filter((s) => s.messages.length > 0),
    [sessions],
  );

  const currentChapterSavedSessions = useMemo(
    () => savedSessions.filter((s) => s.chapterId === currentUnitMeta.chapterId),
    [savedSessions, currentUnitMeta.chapterId],
  );

  const groupedHistory = useMemo(() => {
    const source = historyScope === 'current' ? currentChapterSavedSessions : savedSessions;
    return groupSessionsByChapter(source, chapters);
  }, [historyScope, currentChapterSavedSessions, savedSessions, chapters]);

  const isViewingOtherUnit = Boolean(
    activeSession &&
      activeContext &&
      (activeSession.chapterId !== activeContext.chapterId || activeSession.unitId !== activeContext.unitId),
  );

  // Persist locally whenever sessions change outside of high-frequency streaming ticks
  useEffect(() => {
    if (!streaming) {
      saveAIChatSessions(sessions);
    }
  }, [sessions, streaming]);

  // Automatically switch active conversation when user switches study unit in main workspace
  useEffect(() => {
    const nextUnitKey = `${currentUnitMeta.chapterId}:${currentUnitMeta.unitId}`;
    if (nextUnitKey === prevUnitKeyRef.current) return;
    prevUnitKeyRef.current = nextUnitKey;

    if (streaming) return;
    const matched = getLatestSessionForUnit(
      sessions,
      currentUnitMeta.chapterId,
      currentUnitMeta.unitId,
    );
    setActiveSessionId(matched?.id ?? null);
    setEditingMessageId(null);
  }, [currentUnitMeta.chapterId, currentUnitMeta.unitId, sessions, streaming]);

  const scrollToBottomNow = useCallback((smooth = false) => {
    const el = scrollContainerRef.current;
    autoScrollLockedRef.current = true;
    setShowJumpToBottom(false);
    if (!el) return;
    programmaticScrollRef.current = true;
    if (smooth) {
      let cleared = false;
      const clearGuard = () => {
        if (cleared) return;
        cleared = true;
        programmaticScrollRef.current = false;
      };
      el.addEventListener('scrollend', clearGuard, { once: true });
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
      window.setTimeout(clearGuard, 800);
    } else {
      el.scrollTop = el.scrollHeight;
      requestAnimationFrame(() => {
        programmaticScrollRef.current = false;
      });
    }
  }, []);

  const handleMessagesScroll = () => {
    const el = scrollContainerRef.current;
    if (!el || programmaticScrollRef.current) return;
    const locked = computeNextAutoScrollLock({
      metrics: {
        scrollTop: el.scrollTop,
        clientHeight: el.clientHeight,
        scrollHeight: el.scrollHeight,
      },
    });
    autoScrollLockedRef.current = locked;
    setShowJumpToBottom(!locked);
  };

  const handleMessagesWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (shouldDetachAutoScrollOnWheel(e.deltaY)) {
      programmaticScrollRef.current = false;
      autoScrollLockedRef.current = false;
      const el = scrollContainerRef.current;
      if (el && el.scrollHeight > el.clientHeight + 8) {
        setShowJumpToBottom(true);
      }
    }
  };

  const handleMessagesTouchStart = () => {
    programmaticScrollRef.current = false;
  };

  const handleMessagesPointerDown = () => {
    programmaticScrollRef.current = false;
  };

  // Snap to bottom when opening drawer, leaving history view, or switching conversations
  useEffect(() => {
    if (open && !historyOpen) {
      scrollToBottomNow(false);
    }
  }, [open, historyOpen, activeSessionId, scrollToBottomNow]);

  // Follow new streaming tokens ONLY while the user remains anchored near the bottom
  useEffect(() => {
    if (!open || historyOpen || !autoScrollLockedRef.current) return;
    const el = scrollContainerRef.current;
    if (!el) return;
    programmaticScrollRef.current = true;
    el.scrollTop = el.scrollHeight;
    requestAnimationFrame(() => {
      programmaticScrollRef.current = false;
    });
  }, [messages, open, historyOpen]);

  // Keyboard shortcut Cmd/Ctrl + K to toggle AI drawer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onToggle(!open);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onToggle]);

  // Handle external "Ask AI" requests from exercises or lesson notes
  useEffect(() => {
    if (pendingPrompt && pendingPrompt.nonce !== lastNonceRef.current) {
      lastNonceRef.current = pendingPrompt.nonce;
      onToggle(true);
      setHistoryOpen(false);
      void sendMessage(pendingPrompt.prompt, pendingPrompt.contextLabel, {
        forceCurrentUnit: true,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPrompt]);

  const toggleThinking = (id: string) => {
    setExpandedThinkingIds((prev) => ({
      ...prev,
      [id]: !(prev[id] ?? aiConfig.showThinkingByDefault),
    }));
  };

  const stopStreaming = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
  };

  const startEditMessage = (target: AIMessage) => {
    if (streaming) {
      stopStreaming();
    }
    setEditingMessageId(target.id);
    setInput(target.content);
    setAttachedImages(target.images ? [...target.images] : []);
    setImageWarning(null);
    setHistoryOpen(false);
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
    setImageWarning(null);
  };

  const handleStopAndEdit = () => {
    stopStreaming();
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

  const handleAddFiles = async (files: FileList | File[]) => {
    setImageWarning(null);
    const { attachments, warning } = await processImageFiles(files, attachedImages.length);
    if (warning) setImageWarning(warning);
    if (attachments.length > 0) {
      setAttachedImages((prev) => [...prev, ...attachments].slice(0, MAX_IMAGE_ATTACHMENTS));
    }
  };

  const removeAttachedImage = (id: string) => {
    setAttachedImages((prev) => prev.filter((img) => img.id !== id));
    setImageWarning(null);
  };

  const handleStartNewSession = () => {
    if (streaming) return;
    setActiveSessionId(null);
    setEditingMessageId(null);
    setHistoryOpen(false);
  };

  const handleReturnToCurrentUnit = () => {
    const matched = getLatestSessionForUnit(
      sessions,
      currentUnitMeta.chapterId,
      currentUnitMeta.unitId,
    );
    setActiveSessionId(matched?.id ?? null);
    setEditingMessageId(null);
    setHistoryOpen(false);
  };

  const handleDeleteSession = (sessionId: string) => {
    if (streaming && activeSessionId === sessionId) {
      stopStreaming();
    }
    setSessions((prev) => deleteChatSession(prev, sessionId));
    if (activeSessionId === sessionId) {
      const remaining = deleteChatSession(sessions, sessionId);
      const nextMatch = getLatestSessionForUnit(
        remaining,
        currentUnitMeta.chapterId,
        currentUnitMeta.unitId,
      );
      setActiveSessionId(nextMatch?.id ?? null);
    }
  };

  const sendMessage = async (
    rawText?: string,
    overrideContextLabel?: string,
    opts?: { forceCurrentUnit?: boolean; replaceFromMessageId?: string },
  ) => {
    const imgsToSend = rawText ? [] : attachedImages;
    const rawTrimmed = (rawText ?? input).trim();
    if ((!rawTrimmed && imgsToSend.length === 0) || streaming) return;
    const text = rawTrimmed || '请识别并分析附带图片中的公式、题目或推导步骤。';
    const replaceId = opts?.replaceFromMessageId ?? (!rawText ? editingMessageId ?? undefined : undefined);

    const now = Date.now();

    // Resolve which session receives this turn
    let targetSession: AIChatSession | null = activeSession;
    if (
      opts?.forceCurrentUnit &&
      targetSession &&
      (targetSession.chapterId !== currentUnitMeta.chapterId ||
        targetSession.unitId !== currentUnitMeta.unitId)
    ) {
      targetSession =
        getLatestSessionForUnit(sessions, currentUnitMeta.chapterId, currentUnitMeta.unitId) ?? null;
    }

    const targetSessionId =
      targetSession?.id ?? `chat-${now}-${Math.random().toString(36).slice(2, 7)}`;
    const targetMeta: ChatUnitMeta = targetSession
      ? {
          chapterId: targetSession.chapterId,
          chapterCode: targetSession.chapterCode,
          unitId: targetSession.unitId,
          unitTitle: targetSession.unitTitle,
        }
      : currentUnitMeta;

    const rawPriorMessages = targetSession?.messages ?? [];
    const rewind = replaceId
      ? rewindMessagesBeforeUserTurn(rawPriorMessages, replaceId, 0)
      : null;
    const priorMessages = rewind?.found ? rewind.truncatedMessages : rawPriorMessages;

    setActiveSessionId(targetSessionId);
    setHistoryOpen(false);
    autoScrollLockedRef.current = true;
    setShowJumpToBottom(false);

    const userMsg: AIMessage = {
      id: `u-${now}`,
      role: 'user',
      content: text,
      images: imgsToSend.length > 0 ? imgsToSend : undefined,
      style: styleId,
      contextLabel: overrideContextLabel ?? (attachContext ? activeContext?.label : undefined),
      timestamp: now,
    };

    const assistantId = `a-${now + 1}`;
    const placeholderAssistant: AIMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      thinking: '',
      style: styleId,
      timestamp: now + 1,
      isStreaming: true,
    };

    if (!rawText) {
      setInput('');
      setAttachedImages([]);
      setImageWarning(null);
      setEditingMessageId(null);
    }

    setSessions((prev) =>
      updateSessionMessages(
        prev,
        targetSessionId,
        targetMeta,
        (prevMsgs) => {
          const baseMsgs = replaceId
            ? rewindMessagesBeforeUserTurn(prevMsgs, replaceId, 0).truncatedMessages
            : prevMsgs;
          return [...baseMsgs, userMsg, placeholderAssistant];
        },
        now,
      ),
    );

    if (!isAIConfigReady(aiConfig)) {
      setSessions((prev) =>
        updateSessionMessages(
          prev,
          targetSessionId,
          targetMeta,
          (prevMsgs) =>
            prevMsgs.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    isStreaming: false,
                    isError: true,
                    content:
                      '当前尚未配置可用的本地模型或 API Key。请点击右上角 **「配置接口」** 填入 Ollama / DeepSeek / OpenAI / Gemini 信息（请求优先从你的浏览器本地直连）。',
                  }
                : m,
            ),
          Date.now(),
        ),
      );
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setStreaming(true);
    const startTs = Date.now();

    const styleMeta = getStyleMeta(styleId);
    const contextBlock =
      attachContext && activeContext
        ? `\n\n【当前学习上下文：${activeContext.label}】\n${activeContext.content.slice(0, 6000)}`
        : '';

    const historyPool = priorMessages.filter((m) => !m.isError && !m.id.startsWith('demo-')).slice(-8);
    let keptImageHistoryCount = 0;
    const historyMessages = [...historyPool]
      .reverse()
      .map((m) => {
        const keepImgs = m.role === 'user' && m.images && m.images.length > 0 && keptImageHistoryCount < 1;
        if (keepImgs) keptImageHistoryCount += 1;
        return {
          role: m.role,
          content: m.content,
          images: keepImgs ? m.images : undefined,
        };
      })
      .reverse();

    try {
      await streamAIChat(
        aiConfig,
        [
          { role: 'system', content: styleMeta.systemPrompt + contextBlock },
          ...historyMessages,
          { role: 'user', content: text, images: imgsToSend.length > 0 ? imgsToSend : undefined },
        ],
        {
          signal: controller.signal,
          onUpdate: (partial) => {
            setSessions((prev) =>
              updateSessionMessages(
                prev,
                targetSessionId,
                targetMeta,
                (prevMsgs) =>
                  prevMsgs.map((m) =>
                    m.id === assistantId
                      ? {
                          ...m,
                          content: partial.content,
                          thinking: partial.thinking,
                        }
                      : m,
                  ),
                Date.now(),
              ),
            );
          },
        },
      );

      setSessions((prev) =>
        updateSessionMessages(
          prev,
          targetSessionId,
          targetMeta,
          (prevMsgs) =>
            prevMsgs.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    isStreaming: false,
                    durationMs: Date.now() - startTs,
                  }
                : m,
            ),
          Date.now(),
        ),
      );
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      const errMsg = isAbort
        ? '已手动停止生成。'
        : err instanceof Error
          ? err.message
          : '请求失败，请检查网络或本地模型 CORS 配置。';

      setSessions((prev) =>
        updateSessionMessages(
          prev,
          targetSessionId,
          targetMeta,
          (prevMsgs) =>
            prevMsgs.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    isStreaming: false,
                    isError: !isAbort,
                    content: m.content || errMsg,
                  }
                : m,
            ),
          Date.now(),
        ),
      );
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  const handleInsertThinkingDemo = () => {
    const now = Date.now();
    const demo = buildThinkingDemoMessage(activeContext?.label ?? '信息熵与KL散度');
    const targetSessionId =
      activeSession?.id ?? `chat-${now}-${Math.random().toString(36).slice(2, 7)}`;
    const targetMeta = activeSession
      ? {
          chapterId: activeSession.chapterId,
          chapterCode: activeSession.chapterCode,
          unitId: activeSession.unitId,
          unitTitle: activeSession.unitTitle,
        }
      : currentUnitMeta;

    setActiveSessionId(targetSessionId);
    setSessions((prev) =>
      updateSessionMessages(
        prev,
        targetSessionId,
        targetMeta,
        (prevMsgs) => [
          ...prevMsgs,
          {
            ...demo,
            id: `${demo.id}-${now}`,
          },
        ],
        now,
      ),
    );
    setExpandedThinkingIds((prev) => ({ ...prev, [`${demo.id}-${now}`]: true }));
  };

  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDesktopSplit || e.button !== 0) return;
    e.preventDefault();
    onResizingChange(true);
    const prevUserSelect = document.body.style.userSelect;
    const prevCursor = document.body.style.cursor;
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'col-resize';

    const onMove = (ev: PointerEvent) => {
      const nextWidth = window.innerWidth - ev.clientX;
      onResizeWidth(nextWidth);
    };

    const onUp = () => {
      onResizingChange(false);
      document.body.style.userSelect = prevUserSelect;
      document.body.style.cursor = prevCursor;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleResizeKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!isDesktopSplit) return;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onResizeWidth(width + 24);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      onResizeWidth(width - 24);
    } else if (e.key === 'Home') {
      e.preventDefault();
      onResetWidth();
    }
  };

  const activeStyle = getStyleMeta(styleId);
  const maxAllowedWidth = getMaxAISidebarWidth(viewportWidth);

  return (
    <>
      {/* Floating Bubble Button (Paper-Workbench style, crisp circular trigger, no decorative pulse) */}
      {!open && (
        <button
          type="button"
          onClick={() => onToggle(true)}
          aria-label="打开本地直连 AI 伴学侧栏"
          title="打开 AI 伴学侧栏 (⌘K / Ctrl+K)"
          className="fixed bottom-6 right-6 z-40 flex h-13 w-13 items-center justify-center rounded-full bg-slate-900 text-white shadow-lg shadow-slate-900/20 ring-1 ring-slate-700/60 hover:bg-sky-800 hover:scale-[1.03] active:scale-[0.98] transition-all cursor-pointer"
        >
          <Sparkles className="h-5 w-5" />
        </button>
      )}

      {/* Docked Collapsible & Resizable Right-Hand AI Workbench Sidebar */}
      <aside
        aria-label="AI 伴学侧栏"
        aria-hidden={!open}
        style={isDesktopSplit ? { width: `${width}px` } : undefined}
        className={`fixed top-0 right-0 z-40 h-full w-full border-l border-slate-200 bg-white flex flex-col ${
          isDesktopSplit ? 'shadow-sm' : 'shadow-2xl'
        } ${isResizing ? 'transition-none' : 'transition-all duration-200 ease-out'} ${
          open ? 'translate-x-0 visible' : 'translate-x-full invisible pointer-events-none'
        }`}
      >
        {/* Paper-Workbench Draggable Left-Edge Resize Handle */}
        {open && isDesktopSplit && (
          <div
            role="separator"
            tabIndex={0}
            aria-orientation="vertical"
            aria-label="拖拽调节 AI 侧栏宽度"
            aria-valuemin={MIN_AI_SIDEBAR_WIDTH}
            aria-valuemax={maxAllowedWidth}
            aria-valuenow={width}
            title={`拖拽调节宽度（双击恢复默认 ${DEFAULT_AI_SIDEBAR_WIDTH}px）`}
            onPointerDown={handleResizePointerDown}
            onDoubleClick={onResetWidth}
            onKeyDown={handleResizeKeyDown}
            className="group absolute top-0 left-0 -ml-1.5 z-50 flex h-full w-3 cursor-col-resize items-center justify-center focus:outline-none"
          >
            <div
              className={`h-full w-0.5 transition-colors ${
                isResizing ? 'bg-sky-600' : 'bg-transparent group-hover:bg-sky-500/80 group-focus:bg-sky-500'
              }`}
            />
            <div
              className={`pointer-events-none absolute top-1/2 -translate-y-1/2 h-9 w-1 rounded-full transition-colors ${
                isResizing
                  ? 'bg-sky-600'
                  : 'bg-slate-300/80 group-hover:bg-sky-600 group-focus:bg-sky-600'
              }`}
            />
          </div>
        )}
        {/* Sidebar Header */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 bg-slate-50/80">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-900 text-white">
              <Bot className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 truncate">AI 伴学工作台</div>
              <div className="text-[11px] text-slate-500 font-mono truncate">
                {aiConfig.model} · 思考:{getThinkingEffortMeta(aiConfig.thinkingEffort).shortLabel}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setHistoryOpen((v) => !v)}
              aria-pressed={historyOpen}
              title="按单元查看本地保存的对话历史"
              className={`inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium transition-colors cursor-pointer ${
                historyOpen
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>历史</span>
              {savedSessions.length > 0 && (
                <span
                  className={`font-mono text-[10px] tabular-nums ${
                    historyOpen ? 'text-sky-300' : 'text-slate-400'
                  }`}
                >
                  {savedSessions.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={handleStartNewSession}
              disabled={streaming}
              title="在当前单元开启新对话"
              aria-label="开启新对话"
              className="rounded p-1.5 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 disabled:opacity-40 cursor-pointer"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenConfig}
              title="配置本地模型或 API 接口"
              aria-label="配置 AI 接口"
              className="rounded p-1.5 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 cursor-pointer"
            >
              <Settings2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onToggle(false)}
              aria-label="收起 AI 侧栏"
              className="rounded p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Style Switcher + Context Bar (Hidden while browsing history archive) */}
        {!historyOpen && (
          <div className="border-b border-slate-200 px-4 py-2.5 space-y-2 bg-white">
            <div className="grid grid-cols-4 gap-1">
              {AI_STYLES.map((style) => {
                const active = style.id === styleId;
                return (
                  <button
                    key={style.id}
                    type="button"
                    onClick={() => setStyleId(style.id)}
                    title={style.shortDesc}
                    className={`rounded px-2 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-sky-700 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900'
                    }`}
                  >
                    {style.label}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
              <span className="truncate">{activeStyle.shortDesc}</span>
              {activeContext && (
                <label className="inline-flex items-center gap-1.5 shrink-0 cursor-pointer text-slate-700 font-medium">
                  <input
                    type="checkbox"
                    checked={attachContext}
                    onChange={(e) => setAttachContext(e.target.checked)}
                    className="h-3.5 w-3.5 accent-sky-700 rounded"
                  />
                  <Link2 className="h-3 w-3 text-sky-700" />
                  附带当前节
                </label>
              )}
            </div>
            {/* Quick Thinking Effort Strip */}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className="text-[11px] font-medium text-slate-500 shrink-0">思考力度：</span>
              <div className="flex items-center gap-1" role="group" aria-label="侧栏思考力度快捷切换">
                {THINKING_EFFORT_OPTIONS.map((opt) => {
                  const active = aiConfig.thinkingEffort === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      title={opt.desc}
                      onClick={() => onChangeThinkingEffort(opt.id)}
                      className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Active Session Context Strip (Shows unit tag + delete current conversation or back-to-unit button) */}
        {!historyOpen && activeSession && messages.length > 0 && (
          <div
            className={`flex items-center justify-between gap-2 border-b px-4 py-1.5 text-[11px] ${
              isViewingOtherUnit
                ? 'border-amber-200 bg-amber-50/70 text-amber-900'
                : 'border-slate-200/80 bg-slate-50/90 text-slate-600'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-mono font-semibold text-sky-800 shrink-0">
                {activeSession.chapterCode}
              </span>
              <span className="truncate">{activeSession.title}</span>
              <span className="text-slate-400 shrink-0">· 已本地保存</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {isViewingOtherUnit && onJumpToUnit && (
                <button
                  type="button"
                  onClick={() => onJumpToUnit(activeSession.chapterId, activeSession.unitId)}
                  className="inline-flex items-center gap-0.5 font-medium text-sky-800 hover:underline cursor-pointer"
                >
                  跳转单元
                  <ArrowUpRight className="h-3 w-3" />
                </button>
              )}
              {isViewingOtherUnit && (
                <button
                  type="button"
                  onClick={handleReturnToCurrentUnit}
                  className="font-medium text-amber-900 hover:underline cursor-pointer"
                >
                  回当前节
                </button>
              )}
              <button
                type="button"
                onClick={() => handleDeleteSession(activeSession.id)}
                title="删除当前对话记录"
                aria-label="删除当前对话记录"
                className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-rose-700 cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          </div>
        )}

        {/* Main Body: Either Per-Unit History Panel OR Active Conversation */}
        {historyOpen ? (
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 bg-[#F8FAFC]">
            {/* History Scope Filter Bar */}
            <div className="flex items-center justify-between gap-2">
              <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5">
                <button
                  type="button"
                  onClick={() => setHistoryScope('all')}
                  className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    historyScope === 'all'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  全部单元 ({savedSessions.length})
                </button>
                <button
                  type="button"
                  onClick={() => setHistoryScope('current')}
                  className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    historyScope === 'current'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  当前 {currentUnitMeta.chapterCode} ({currentChapterSavedSessions.length})
                </button>
              </div>
              <button
                type="button"
                onClick={handleStartNewSession}
                className="inline-flex items-center gap-1 rounded border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-800 hover:bg-sky-100 cursor-pointer"
              >
                <MessageSquarePlus className="h-3 w-3" />
                新对话
              </button>
            </div>

            {groupedHistory.length === 0 ? (
              <div className="rounded-lg border border-slate-200 bg-white p-5 text-center space-y-2">
                <FolderOpen className="h-6 w-6 text-slate-300 mx-auto" />
                <div className="text-xs font-semibold text-slate-800">
                  {historyScope === 'current'
                    ? `${currentUnitMeta.chapterCode} 暂无本地对话记录`
                    : '暂无本地对话记录'}
                </div>
                <p className="text-[11px] leading-relaxed text-slate-500">
                  每次提问与追问都会自动按所属课程单元分类保存在浏览器本地，随时回看、刷新不丢失。
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {groupedHistory.map((group) => {
                  const isCollapsed = Boolean(collapsedChapterIds[group.chapterId]);
                  const isCurrentChapter = group.chapterId === currentUnitMeta.chapterId;

                  return (
                    <section
                      key={group.chapterId}
                      aria-label={`${group.chapterCode} 对话历史`}
                      className="rounded-lg border border-slate-200 bg-white overflow-hidden"
                    >
                      <button
                        type="button"
                        aria-expanded={!isCollapsed}
                        onClick={() =>
                          setCollapsedChapterIds((prev) => ({
                            ...prev,
                            [group.chapterId]: !prev[group.chapterId],
                          }))
                        }
                        className="flex w-full items-center justify-between gap-2 bg-slate-50/80 px-3 py-2 text-left hover:bg-slate-100/80 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          {isCollapsed ? (
                            <ChevronRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          )}
                          <span
                            className={`font-mono text-[11px] font-bold shrink-0 ${
                              isCurrentChapter ? 'text-sky-700' : 'text-slate-700'
                            }`}
                          >
                            {group.chapterCode}
                          </span>
                          <span className="text-xs font-semibold text-slate-900 truncate">
                            {group.chapterTitle}
                          </span>
                        </div>
                        <span className="font-mono text-[10px] text-slate-500 shrink-0 tabular-nums">
                          {group.sessions.length} 条对话
                        </span>
                      </button>

                      {!isCollapsed && (
                        <div className="divide-y divide-slate-100">
                          {group.sessions.map((session) => {
                            const selected = session.id === activeSessionId;
                            const turns = Math.max(
                              1,
                              session.messages.filter((m) => m.role === 'user').length,
                            );

                            return (
                              <div
                                key={session.id}
                                className={`group flex items-start justify-between gap-2 px-3 py-2.5 transition-colors ${
                                  selected
                                    ? 'bg-sky-50/70 border-l-2 border-l-sky-600'
                                    : 'hover:bg-slate-50'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActiveSessionId(session.id);
                                    setEditingMessageId(null);
                                    setHistoryOpen(false);
                                  }}
                                  className="flex-1 min-w-0 text-left cursor-pointer"
                                >
                                  <div className="text-xs font-semibold text-slate-900 truncate">
                                    {session.title}
                                  </div>
                                  <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500">
                                    <span className="truncate">{session.unitTitle}</span>
                                    <span className="shrink-0 font-mono text-[10px] text-slate-400">
                                      {turns} 问 · {formatShortTimestamp(session.updatedAt)}
                                    </span>
                                  </div>
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDeleteSession(session.id);
                                  }}
                                  aria-label={`删除对话 ${session.title}`}
                                  title="删除该对话"
                                  className="mt-0.5 rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700 cursor-pointer shrink-0"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            )}

            <div className="pt-1 text-center text-[11px] text-slate-400">
              对话记录按课程单元保存在本机浏览器 localStorage 中
            </div>
          </div>
        ) : (
          <div className="relative flex-1 min-h-0 flex flex-col bg-[#F8FAFC]">
            <div
              ref={scrollContainerRef}
              onScroll={handleMessagesScroll}
              onWheel={handleMessagesWheel}
              onTouchStart={handleMessagesTouchStart}
              onPointerDown={handleMessagesPointerDown}
              aria-label="AI 对话消息列表"
              className="flex-1 overflow-y-auto px-4 py-4 space-y-4"
            >
            {messages.length === 0 ? (
              <div className="space-y-4 pt-2">
                <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      当前挂载：{activeContext?.label ?? '全局课程上下文'}
                    </div>
                    {currentChapterSavedSessions.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setHistoryScope('current');
                          setHistoryOpen(true);
                        }}
                        className="shrink-0 text-[11px] font-medium text-sky-700 hover:underline cursor-pointer"
                      >
                        本单元 {currentChapterSavedSessions.length} 条历史
                      </button>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    支持本地直连模型、上传或粘贴手写图提问；所有对话自动按当前单元保存在本地浏览器中。模型输出的{' '}
                    <code className="font-mono text-[11px] bg-slate-100 px-1 rounded">&lt;think&gt;</code> 与{' '}
                    <code className="font-mono text-[11px] bg-slate-100 px-1 rounded">reasoning_content</code> 会自动折叠。
                  </p>
                  <div className="pt-1 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleInsertThinkingDemo}
                      className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-sky-400 hover:text-sky-800 cursor-pointer"
                    >
                      预览思考链折叠效果
                    </button>
                    <button
                      type="button"
                      onClick={onOpenConfig}
                      className="rounded border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-800 hover:bg-sky-100 cursor-pointer"
                    >
                      配置本地模型 / API
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 px-0.5">
                    认知边界快捷追问
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {QUICK_PROMPTS.map((qp) => (
                      <button
                        key={qp.label}
                        type="button"
                        onClick={() => void sendMessage(qp.text)}
                        className="rounded-md border border-slate-200 bg-white px-3 py-2 text-left text-xs text-slate-700 hover:border-sky-400 hover:text-sky-900 transition-colors cursor-pointer"
                      >
                        <span className="font-semibold text-slate-900">{qp.label}</span>
                        <span className="block text-[11px] text-slate-500 mt-0.5 line-clamp-1">{qp.text}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg, msgIndex) => {
                const isUser = msg.role === 'user';
                const isThinkOpen = expandedThinkingIds[msg.id] ?? aiConfig.showThinkingByDefault;
                const isBeingEdited = editingMessageId === msg.id;
                const isLastAssistantAbortedOrError =
                  !isUser &&
                  msgIndex === messages.length - 1 &&
                  !msg.isStreaming &&
                  (msg.isError || msg.content === '已手动停止生成。');

                return (
                  <div key={msg.id} className={`flex min-w-0 max-w-full flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                    {msg.contextLabel && isUser && (
                      <span className="mb-1 text-[10px] text-slate-400">上下文：{msg.contextLabel}</span>
                    )}
                    <div
                      className={`min-w-0 max-w-full rounded-lg px-3.5 py-2.5 text-sm ${
                        isUser
                          ? `max-w-[92%] bg-slate-900 text-white ${isBeingEdited ? 'ring-2 ring-amber-400 ring-offset-1' : ''}`
                          : msg.isError
                            ? 'border border-rose-200 bg-rose-50 text-rose-900 w-full overflow-x-hidden'
                            : 'border border-slate-200 bg-white text-slate-800 w-full overflow-x-hidden'
                      }`}
                    >
                      {/* Collapsible Thinking / Reasoning Accordion */}
                      {!isUser && msg.thinking && (
                        <div className="mb-2.5 rounded border border-slate-200/90 bg-slate-50/80 overflow-hidden">
                          <button
                            type="button"
                            aria-expanded={isThinkOpen}
                            onClick={() => toggleThinking(msg.id)}
                            className="flex w-full items-center justify-between px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                          >
                            <span className="inline-flex items-center gap-1">
                              {isThinkOpen ? (
                                <ChevronDown className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5" />
                              )}
                              思考过程（Thinking · {msg.thinking.length} 字）
                            </span>
                            <span className="font-mono text-[10px] text-slate-400">
                              {msg.isStreaming ? '推理中...' : msg.durationMs ? `${(msg.durationMs / 1000).toFixed(1)}s` : '已折叠'}
                            </span>
                          </button>
                          {isThinkOpen && (
                            <div className="border-t border-slate-200/70 px-3 pt-2 pb-3 text-xs text-slate-600 bg-slate-50 max-h-72 overflow-y-auto">
                              <MarkdownMath content={msg.thinking} compact />
                            </div>
                          )}
                        </div>
                      )}

                      {isUser ? (
                        <div className="space-y-2">
                          {msg.images && msg.images.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {msg.images.map((img) => (
                                <img
                                  key={img.id}
                                  src={img.dataUrl}
                                  alt={img.name}
                                  className="h-20 w-20 rounded border border-white/25 object-cover bg-slate-800"
                                />
                              ))}
                            </div>
                          )}
                          <div className="whitespace-pre-wrap text-[13px] leading-relaxed">{msg.content}</div>
                        </div>
                      ) : msg.content ? (
                        <MarkdownMath content={msg.content} compact />
                      ) : (
                        <div className="text-xs text-slate-400 py-1">
                          {msg.thinking ? '思考中，即将输出正式解答...' : '正在建立本地直连...'}
                        </div>
                      )}

                      {isLastAssistantAbortedOrError && lastEditableUserMessage && (
                        <div className="mt-2.5 pt-2 border-t border-current/15 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEditMessage(lastEditableUserMessage)}
                            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800 hover:border-sky-500 hover:text-sky-800 cursor-pointer"
                          >
                            <RotateCcw className="h-3 w-3 text-sky-700" />
                            <span>修改上一条并重发</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {isUser ? (
                      <div className="mt-1 flex items-center gap-2 px-0.5">
                        {isBeingEdited ? (
                          <span className="text-[11px] font-medium text-amber-700">正在下方修改此条...</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startEditMessage(msg)}
                            aria-label="修改该条提问并重新发送"
                            className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-sky-700 transition-colors cursor-pointer"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>修改重问</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      !msg.isStreaming &&
                      msg.content.trim().length > 0 && (
                        <div className="mt-1 flex items-center gap-2 px-0.5">
                          <button
                            type="button"
                            onClick={() => void handleCopyRawReply(msg.id, msg.content)}
                            aria-label="复制模型回复原文"
                            title="复制渲染前的原始 Markdown 与 LaTeX 源码"
                            className={`inline-flex items-center gap-1 text-[11px] transition-colors cursor-pointer ${
                              copiedMessageId === msg.id
                                ? 'font-medium text-emerald-700'
                                : 'text-slate-400 hover:text-sky-700'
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
                        </div>
                      )
                    )}
                  </div>
                );
              })
            )}
            </div>

            {showJumpToBottom && messages.length > 0 && (
              <button
                type="button"
                onClick={() => scrollToBottomNow(!streaming)}
                aria-label="回到底部查看最新输出"
                className="absolute bottom-3 right-4 z-10 inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white/95 px-2.5 py-1.5 text-xs font-medium text-slate-800 shadow-md backdrop-blur-xs hover:border-sky-500 hover:text-sky-800 transition-colors cursor-pointer"
              >
                <ArrowDown className="h-3.5 w-3.5 text-sky-700" />
                <span>{streaming ? '正在输出 · 回到底部' : '回到底部'}</span>
              </button>
            )}
          </div>
        )}

        {/* Composer (Supports LaTeX chips, image upload, Ctrl+V paste, and drag-drop) */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files?.length) {
              void handleAddFiles(e.dataTransfer.files);
            }
          }}
          className={`border-t border-slate-200 bg-white px-3 pb-3 pt-1.5 space-y-2 transition-colors ${
            isDragging ? 'bg-sky-50/70 ring-2 ring-inset ring-sky-400' : ''
          }`}
        >
          {/* Top Vertical Drag-Resize Handle for Sidebar Composer Height */}
          <div
            role="separator"
            aria-orientation="horizontal"
            aria-label="上下拖拽调整 AI 侧栏输入框高度"
            aria-valuemin={MIN_SIDEBAR_COMPOSER_HEIGHT}
            aria-valuemax={MAX_SIDEBAR_COMPOSER_HEIGHT}
            aria-valuenow={composerHeight}
            data-testid="sidebar-composer-resize-handle"
            onPointerDown={handleComposerResizeStart}
            onDoubleClick={() => setComposerHeight(DEFAULT_SIDEBAR_COMPOSER_HEIGHT)}
            title="按住上下拖拽调整输入框高度（双击恢复默认）"
            className="group -mx-3 -mt-1.5 flex h-3 cursor-row-resize items-center justify-center select-none touch-none"
          >
            <span
              className={`h-1 w-10 rounded-full transition-colors ${
                isResizingComposer
                  ? 'bg-sky-600'
                  : 'bg-slate-200 group-hover:bg-sky-400'
              }`}
            />
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) {
                void handleAddFiles(e.target.files);
              }
              e.target.value = '';
            }}
          />

          {editingMessageId && (
            <div
              data-testid="sidebar-edit-banner"
              className="flex items-center justify-between gap-2 rounded-md border border-amber-300 bg-amber-50/90 px-2.5 py-1.5 text-[11px] text-amber-950"
            >
              <span className="inline-flex items-center gap-1.5 font-medium truncate">
                <Pencil className="h-3 w-3 text-amber-700 shrink-0" />
                <span className="truncate">正在修改上一条提问（发送后替换原提问及后续回复）</span>
              </span>
              <button
                type="button"
                onClick={cancelEditMessage}
                className="shrink-0 font-semibold text-amber-800 hover:underline cursor-pointer"
              >
                取消
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-1">
            <div className="flex flex-wrap items-center gap-1">
              {[
                { label: '$公式$', ins: '$ $' },
                { label: '$$块$$', ins: '$$ $$' },
                { label: 'D(p‖q)', ins: '$D(p\\|q)$' },
                { label: 'I(X;Y)', ins: '$I(X;Y)$' },
              ].map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => setInput((prev) => prev + chip.ins)}
                  className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 hover:border-sky-400 hover:text-sky-800 cursor-pointer"
                >
                  {chip.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              {!editingMessageId && lastEditableUserMessage && !streaming && (
                <button
                  type="button"
                  onClick={() => startEditMessage(lastEditableUserMessage)}
                  title="修改上一条提问并重发（空输入框按 ↑ 键也可召回）"
                  className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-sky-400 hover:text-sky-800 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3 text-sky-700" />
                  <span>改上一条</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title={`上传或粘贴手写公式/题目截图（最多 ${MAX_IMAGE_ATTACHMENTS} 张）`}
                className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-sky-400 hover:text-sky-800 cursor-pointer"
              >
                <ImagePlus className="h-3 w-3 text-sky-700" />
                传图{attachedImages.length > 0 ? ` (${attachedImages.length}/${MAX_IMAGE_ATTACHMENTS})` : ''}
              </button>
              <button
                type="button"
                onClick={() =>
                  setComposerHeight((h) =>
                    h >= EXPANDED_SIDEBAR_COMPOSER_HEIGHT - 16
                      ? DEFAULT_SIDEBAR_COMPOSER_HEIGHT
                      : EXPANDED_SIDEBAR_COMPOSER_HEIGHT,
                  )
                }
                aria-label="切换侧栏输入框高度"
                title="一键拉高或恢复侧栏输入框高度（也可直接上下拖拽顶部边框）"
                className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-sky-400 hover:text-sky-800 cursor-pointer"
              >
                {composerHeight >= EXPANDED_SIDEBAR_COMPOSER_HEIGHT - 16 ? (
                  <>
                    <Minimize2 className="h-3 w-3 text-sky-700" />
                    <span>收起</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3 w-3 text-sky-700" />
                    <span>拉高</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {attachedImages.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-slate-200 bg-slate-50/70 p-2">
              {attachedImages.map((img) => (
                <div key={img.id} className="relative group">
                  <img
                    src={img.dataUrl}
                    alt={img.name}
                    className="h-14 w-14 rounded border border-slate-200 object-cover bg-white"
                  />
                  <button
                    type="button"
                    aria-label={`移除图片 ${img.name}`}
                    onClick={() => removeAttachedImage(img.id)}
                    className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-slate-900 text-white hover:bg-rose-600 cursor-pointer"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {imageWarning && <div className="text-[11px] text-amber-800">{imageWarning}</div>}

          <div className="flex items-end gap-2">
            <textarea
              ref={composerInputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onPaste={(e) => {
                const pastedImages = extractClipboardImageFiles(e.clipboardData);
                if (pastedImages.length > 0) {
                  e.preventDefault();
                  void handleAddFiles(pastedImages);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && editingMessageId) {
                  e.preventDefault();
                  cancelEditMessage();
                  return;
                }
                if (
                  e.key === 'ArrowUp' &&
                  !input &&
                  attachedImages.length === 0 &&
                  !editingMessageId &&
                  !streaming &&
                  lastEditableUserMessage
                ) {
                  e.preventDefault();
                  startEditMessage(lastEditableUserMessage);
                  return;
                }
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage();
                }
              }}
              style={{ height: `${composerHeight}px` }}
              placeholder={
                editingMessageId
                  ? '修改你的问题后按 Enter 重新发送（Esc 取消修改）...'
                  : '输入问题、LaTeX 公式，或直接 Ctrl+V 粘贴题目/手写图（可拖拽上方边框调高输入框）...'
              }
              className={`flex-1 resize-y rounded-md border px-3 py-2 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none ${
                editingMessageId
                  ? 'border-amber-400 bg-amber-50/30 focus:border-amber-500'
                  : 'border-slate-300 focus:border-sky-600'
              }`}
            />
            {streaming ? (
              <div className="flex items-center gap-1.5 shrink-0">
                {lastEditableUserMessage && (
                  <button
                    type="button"
                    onClick={handleStopAndEdit}
                    aria-label="停止并修改上一条"
                    title="中断生成并立即编辑刚才发出的提问"
                    className="inline-flex h-9 items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>改写</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={stopStreaming}
                  aria-label="停止生成"
                  title="停止生成"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={!input.trim() && attachedImages.length === 0}
                onClick={() => void sendMessage()}
                aria-label={editingMessageId ? '修改并重新发送' : '发送给 AI'}
                title={editingMessageId ? '修改并重新发送' : '发送给 AI'}
                className={`flex h-9 shrink-0 items-center justify-center gap-1 rounded-md text-white disabled:opacity-40 cursor-pointer ${
                  editingMessageId
                    ? 'bg-amber-600 px-2.5 text-xs font-semibold hover:bg-amber-700'
                    : 'w-9 bg-sky-700 hover:bg-sky-800'
                }`}
              >
                <Send className="h-3.5 w-3.5" />
                {editingMessageId && <span>重发</span>}
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};
