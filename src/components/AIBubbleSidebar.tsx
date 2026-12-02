import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  ChevronDown,
  ChevronRight,
  Link2,
  Send,
  Settings2,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type { AIConfig, AIMessage, AIStyleId, ThinkingEffort } from '../types/learning';
import {
  AI_STYLES,
  buildThinkingDemoMessage,
  getStyleMeta,
  getThinkingEffortMeta,
  isAIConfigReady,
  streamAIChat,
  THINKING_EFFORT_OPTIONS,
} from '../utils/aiClient';
import { MarkdownMath } from './MarkdownMath';

export interface ActiveAIContext {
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
  pendingPrompt: { prompt: string; contextLabel?: string; nonce: number } | null;
}

const QUICK_PROMPTS = [
  { label: '一句话直觉重讲', text: '请用最通俗的物理或生活直觉，三句话内讲透当前知识点的核心本质，并点出最容易考的陷阱。' },
  { label: '费曼连环追问', text: '请扮演严厉的费曼导师，针对当前知识点向我提出 2 个直击认知边界的反问，不要先给答案。' },
  { label: '关键公式逐步推', text: '请用严谨的 LaTeX 一步步推导当前知识点的核心定理，标明每一步使用的不等式或前提条件。' },
  { label: '出一道边界变式题', text: '请围绕当前知识点的易错边界，为我现编 1 道中文检验题（先只出题，等我作答后再给解析）。' },
];

/**
 * Paper-Workbench inspired Floating AI Bubble + Collapsible Right-Hand AI Sidebar.
 * Features:
 * - Expandable Thinking / Reasoning accordion (<think> / reasoning_content)
 * - 4 selectable pedagogical styles
 * - Context attachment toggle
 * - 100% client-side browser-originated requests
 */
export const AIBubbleSidebar: React.FC<AIBubbleSidebarProps> = ({
  open,
  onToggle,
  aiConfig,
  onChangeThinkingEffort,
  onOpenConfig,
  activeContext,
  pendingPrompt,
}) => {
  const [styleId, setStyleId] = useState<AIStyleId>('pragmatic');
  const [attachContext, setAttachContext] = useState(true);
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [expandedThinkingIds, setExpandedThinkingIds] = useState<Record<string, boolean>>({});

  const abortRef = useRef<AbortController | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);
  const lastNonceRef = useRef<number>(0);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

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
      void sendMessage(pendingPrompt.prompt, pendingPrompt.contextLabel);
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

  const sendMessage = async (rawText?: string, overrideContextLabel?: string) => {
    const text = (rawText ?? input).trim();
    if (!text || streaming) return;

    const userMsg: AIMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
      style: styleId,
      contextLabel: overrideContextLabel ?? (attachContext ? activeContext?.label : undefined),
      timestamp: Date.now(),
    };

    const assistantId = `a-${Date.now() + 1}`;
    const placeholderAssistant: AIMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      thinking: '',
      style: styleId,
      timestamp: Date.now(),
      isStreaming: true,
    };

    if (!rawText) setInput('');
    setMessages((prev) => [...prev, userMsg, placeholderAssistant]);

    if (!isAIConfigReady(aiConfig)) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                isStreaming: false,
                isError: true,
                content:
                  '当前尚未配置可用的本地模型或 API Key。请点击右上角 **「配置接口」** 填入 Ollama / DeepSeek / OpenAI / Gemini 信息（请求完全从你的浏览器本地直连）。',
              }
            : m,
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
        ? `\n\n【当前学习上下文：${activeContext.label}】\n${activeContext.content.slice(0, 2600)}`
        : '';

    const historyMessages = messages
      .filter((m) => !m.isError && !m.id.startsWith('demo-'))
      .slice(-8)
      .map((m) => ({
        role: m.role,
        content: m.content,
      }));

    try {
      await streamAIChat(
        aiConfig,
        [
          { role: 'system', content: styleMeta.systemPrompt + contextBlock },
          ...historyMessages,
          { role: 'user', content: text },
        ],
        {
          signal: controller.signal,
          onUpdate: (partial) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      content: partial.content,
                      thinking: partial.thinking,
                    }
                  : m,
              ),
            );
          },
        },
      );

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                isStreaming: false,
                durationMs: Date.now() - startTs,
              }
            : m,
        ),
      );
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      const errMsg = isAbort
        ? '已手动停止生成。'
        : err instanceof Error
          ? err.message
          : '请求失败，请检查网络或本地模型 CORS 配置。';

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                isStreaming: false,
                isError: !isAbort,
                content: m.content || errMsg,
              }
            : m,
        ),
      );
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  const handleInsertThinkingDemo = () => {
    const demo = buildThinkingDemoMessage(activeContext?.label ?? '信息熵与KL散度');
    setMessages((prev) => [...prev, demo]);
    setExpandedThinkingIds((prev) => ({ ...prev, [demo.id]: true }));
  };

  const activeStyle = getStyleMeta(styleId);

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

      {/* Docked Collapsible Right-Hand AI Workbench Sidebar */}
      <aside
        aria-label="AI 伴学侧栏"
        aria-hidden={!open}
        className={`fixed top-0 right-0 z-40 h-full w-full sm:w-[440px] border-l border-slate-200 bg-white shadow-2xl flex flex-col transition-all duration-200 ease-out ${
          open ? 'translate-x-0 visible' : 'translate-x-full invisible pointer-events-none'
        }`}
      >
        {/* Sidebar Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 bg-slate-50/80">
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

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onOpenConfig}
              title="配置本地模型或 API 接口"
              className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 cursor-pointer"
            >
              <Settings2 className="h-3.5 w-3.5" />
              配置
            </button>
            <button
              type="button"
              onClick={() => setMessages([])}
              title="清空当前对话"
              className="rounded p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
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

        {/* Style Switcher + Context Bar */}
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

        {/* Message List */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 bg-[#F8FAFC]">
          {messages.length === 0 ? (
            <div className="space-y-4 pt-2">
              <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2">
                <div className="text-xs font-semibold text-slate-900">
                  当前挂载：{activeContext?.label ?? '全局课程上下文'}
                </div>
                <p className="text-xs leading-relaxed text-slate-600">
                  支持直接连接本机 Ollama / LM Studio 或 DeepSeek / Gemini API。模型输出的{' '}
                  <code className="font-mono text-[11px] bg-slate-100 px-1 rounded">&lt;think&gt;</code> 与{' '}
                  <code className="font-mono text-[11px] bg-slate-100 px-1 rounded">reasoning_content</code> 会自动折叠为可展开的思考面板。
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
            messages.map((msg) => {
              const isUser = msg.role === 'user';
              const isThinkOpen = expandedThinkingIds[msg.id] ?? aiConfig.showThinkingByDefault;

              return (
                <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                  {msg.contextLabel && isUser && (
                    <span className="mb-1 text-[10px] text-slate-400">上下文：{msg.contextLabel}</span>
                  )}
                  <div
                    className={`max-w-[92%] rounded-lg px-3.5 py-2.5 text-sm ${
                      isUser
                        ? 'bg-slate-900 text-white'
                        : msg.isError
                          ? 'border border-rose-200 bg-rose-50 text-rose-900 w-full'
                          : 'border border-slate-200 bg-white text-slate-800 w-full'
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
                      <div className="whitespace-pre-wrap text-[13px] leading-relaxed">{msg.content}</div>
                    ) : msg.content ? (
                      <MarkdownMath content={msg.content} compact />
                    ) : (
                      <div className="text-xs text-slate-400 py-1">
                        {msg.thinking ? '思考中，即将输出正式解答...' : '正在建立本地直连...'}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
          <div ref={listEndRef} />
        </div>

        {/* Composer */}
        <div className="border-t border-slate-200 bg-white p-3 space-y-2">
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

          <div className="flex items-end gap-2">
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage();
                }
              }}
              placeholder="输入问题或 LaTeX 公式（Enter 发送，Shift+Enter 换行）..."
              className="flex-1 resize-none rounded-md border border-slate-300 px-3 py-2 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus:outline-none"
            />
            {streaming ? (
              <button
                type="button"
                onClick={stopStreaming}
                aria-label="停止生成"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
              </button>
            ) : (
              <button
                type="button"
                disabled={!input.trim()}
                onClick={() => void sendMessage()}
                aria-label="发送给 AI"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-sky-700 text-white hover:bg-sky-800 disabled:opacity-40 cursor-pointer"
              >
                <Send className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
};
