import type {
  AIConfig,
  AIConnectionMode,
  AIGradeResult,
  AIMessage,
  AIModelOption,
  AIProviderPreset,
  AIStyleId,
  ImageAttachment,
  ThinkingEffort,
} from '../types/learning';
import { parseDataUrl } from './imageInput';
import { formatAttachmentsForPrompt, type FileAttachment } from './fileAttachments';

export interface ChatMessageInput {
  role: 'system' | 'user' | 'assistant';
  content: string;
  images?: ImageAttachment[];
  attachments?: FileAttachment[];
}

export interface ProviderPresetMeta {
  id: AIProviderPreset;
  label: string;
  badge: string;
  protocol: 'openai' | 'gemini';
  defaultBaseUrl: string;
  defaultModel: string;
  requiresKey: boolean;
  hint: string;
}

export const AI_PROVIDER_PRESETS: ProviderPresetMeta[] = [
  {
    id: 'ollama',
    label: 'Ollama（本机模型）',
    badge: '本地直连',
    protocol: 'openai',
    defaultBaseUrl: 'http://localhost:11434/v1',
    defaultModel: 'deepseek-r1:8b',
    requiresKey: false,
    hint: '需本地运行 Ollama，并设置 OLLAMA_ORIGINS="*" 允许浏览器跨域直连。',
  },
  {
    id: 'lmstudio',
    label: 'LM Studio（本机模型）',
    badge: '本地直连',
    protocol: 'openai',
    defaultBaseUrl: 'http://localhost:1234/v1',
    defaultModel: 'local-model',
    requiresKey: false,
    hint: '在 LM Studio Local Server 中开启 CORS 即可由浏览器直接请求。',
  },
  {
    id: 'deepseek',
    label: 'DeepSeek 官方 API',
    badge: '支持思考链',
    protocol: 'openai',
    defaultBaseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-reasoner',
    requiresKey: true,
    hint: '推荐使用 deepseek-reasoner（自动展开思考过程）或 deepseek-chat。',
  },
  {
    id: 'openai',
    label: 'OpenAI 兼容接口',
    badge: '标准协议',
    protocol: 'openai',
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    requiresKey: true,
    hint: '支持所有 OpenAI Chat Completions 兼容中转或私有部署接口。',
  },
  {
    id: 'siliconflow',
    label: '硅基流动 SiliconFlow',
    badge: '国内直连',
    protocol: 'openai',
    defaultBaseUrl: 'https://api.siliconflow.cn/v1',
    defaultModel: 'deepseek-ai/DeepSeek-R1',
    requiresKey: true,
    hint: '支持 DeepSeek-R1、QwQ-32B 等带 reasoning_content 的开源推理模型。',
  },
  {
    id: 'gemini',
    label: 'Google Gemini（浏览器直连）',
    badge: 'REST直连',
    protocol: 'gemini',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
    requiresKey: true,
    hint: '由你的浏览器直接调用 Gemini REST API，密钥仅存于本地浏览器。',
  },
  {
    id: 'custom',
    label: '自定义兼容端点',
    badge: '自由配置',
    protocol: 'openai',
    defaultBaseUrl: 'http://localhost:8000/v1',
    defaultModel: 'custom-model',
    requiresKey: false,
    hint: '适用于 vLLM、SGLang、OneAPI 等任意 OpenAI 协议服务端。',
  },
];

export const DEFAULT_AI_CONFIG: AIConfig = {
  preset: 'ollama',
  protocol: 'openai',
  baseUrl: 'http://localhost:11434/v1',
  apiKey: '',
  model: 'deepseek-r1:8b',
  temperature: 0.4,
  thinkingEffort: 'default',
  showThinkingByDefault: false,
  connectionMode: 'direct-first',
};

export interface ConnectionModeMeta {
  id: AIConnectionMode;
  label: string;
  shortLabel: string;
  desc: string;
}

export const AI_CONNECTION_MODES: ConnectionModeMeta[] = [
  {
    id: 'direct-first',
    label: '本地直连优先（推荐）',
    shortLabel: '直连优先',
    desc: '默认从浏览器直接发起请求；仅当远程公网 API 缺少 CORS 跨域头时，自动走同源转发兼容。',
  },
  {
    id: 'direct-only',
    label: '仅浏览器直连',
    shortLabel: '仅直连',
    desc: '严格 100% 由浏览器直连（适合本机 Ollama/LM Studio 或已开启 CORS 的接口）。',
  },
  {
    id: 'proxy',
    label: '同源跨域转发',
    shortLabel: '同源转发',
    desc: '直接经由当前应用同源 /api/ai-proxy 转发公网 API（解决 curl 能通但浏览器 CORS/HTTP 拦截的问题）。',
  },
];

export interface ThinkingEffortMeta {
  id: ThinkingEffort;
  label: string;
  shortLabel: string;
  desc: string;
}

export const THINKING_EFFORT_OPTIONS: ThinkingEffortMeta[] = [
  { id: 'default', label: '模型默认', shortLabel: '默认', desc: '不强制覆盖，交由模型按默认策略决定思考深度' },
  { id: 'off', label: '关闭思考', shortLabel: '关闭', desc: '关闭扩展思考，直出结论与公式（最快）' },
  { id: 'low', label: '轻度思考', shortLabel: '低', desc: '轻量校验推导，兼顾速度与准确度' },
  { id: 'medium', label: '平衡推理', shortLabel: '中', desc: '适合常规闭卷计算题与知识点剖析' },
  { id: 'high', label: '深度推理', shortLabel: '高', desc: '分配高思考预算，适合硬核不等式/定理证明' },
];

export function getThinkingEffortMeta(effort: ThinkingEffort): ThinkingEffortMeta {
  return THINKING_EFFORT_OPTIONS.find((item) => item.id === effort) ?? THINKING_EFFORT_OPTIONS[0];
}

export interface AIStyleMeta {
  id: AIStyleId;
  label: string;
  shortDesc: string;
  systemPrompt: string;
}

export const AI_STYLES: AIStyleMeta[] = [
  {
    id: 'pragmatic',
    label: '功利速通',
    shortDesc: '直觉优先、直击考点与本质，拒绝废话',
    systemPrompt: `你是一位极其高效、功利但学术严谨的《信息科学经典理论》速通导师。
要求：
1. 始终先用 1~2 句大白话/物理直觉点破本质，再给最核心的 LaTeX 数学公式（行内用 $...$，块级用 $$...$$）。
2. 直接指出考试/推导中最容易踩的认知边界和陷阱。
3. 回答精炼、信息密度极高，使用清晰的中文结构化表达。`,
  },
  {
    id: 'feynman',
    label: '费曼追问',
    shortDesc: '苏格拉底式反问，逼出你的认知漏洞',
    systemPrompt: `你是采用费曼学习法与苏格拉底式追问的《信息科学经典理论》导师。
要求：
1. 不要一次性把所有答案倒出来，先肯定用户已经理解的正确部分，再精准揪出逻辑跳跃、偷换概念或边界条件缺失的地方。
2. 每次回答末尾给出 1~2 个切中要害的追问，引导用户用自己的语言补全推导或反例。
3. 所有公式严格使用 LaTeX（$...$ 和 $$...$$）。`,
  },
  {
    id: 'rigorous',
    label: '严谨推导',
    shortDesc: '逐步数学证明、假设条件与引理衔接',
    systemPrompt: `你是上海交通大学《信息科学经典理论》课程的数学证明助教。
要求：
1. 严格区分定义、假设条件（例如支撑集、严格正分布、无记忆信道条件、正则性条件等）与定理结论。
2. 推导过程每一步写明所用不等式或定理依据（如链式法则、Log-Sum不等式、数据处理不等式、Fano不等式、Kraft不等式等）。
3. 使用规范的 Markdown 与 LaTeX 数学排版（$...$ 和 $$...$$）。`,
  },
  {
    id: 'mistake-doctor',
    label: '错题解剖',
    shortDesc: '定位思维病根，生成同类变式巩固题',
    systemPrompt: `你是专门负责错题诊断与认知修补的《信息科学经典理论》训练教练。
要求：
1. 针对用户的错解或卡壳点，按【病根定位】→【最小反例/正确推导】→【防错口诀】→【1道极短变式检验题】四步输出。
2. 重点纠正信息论与统计推断中的直觉偏差（如条件互信息可增大、KL散度非对称、两两独立不等于相互独立等）。
3. 公式一律采用 LaTeX（$...$ 和 $$...$$）。`,
  },
];

export function getStyleMeta(styleId: AIStyleId): AIStyleMeta {
  return AI_STYLES.find((s) => s.id === styleId) ?? AI_STYLES[0];
}

/**
 * Pure parser that cleanly separates <think>...</think> (and <thought>...</thought>)
 * blocks from visible Markdown content, including partial mid-stream tags.
 */
export function parseThinkingContent(
  rawContent: string,
  externalReasoning: string = '',
): { thinking: string; content: string; isInsideThink: boolean } {
  const thinkChunks: string[] = [];
  if (externalReasoning.trim()) {
    thinkChunks.push(externalReasoning.trim());
  }

  let remaining = rawContent;
  let isInsideThink = false;

  // Match complete <think>...</think> or <thought>...</thought> blocks
  const closedRegex = /<(?:think|thought)>([\s\S]*?)<\/(?:think|thought)>/gi;
  remaining = remaining.replace(closedRegex, (_match, inner: string) => {
    if (inner.trim()) {
      thinkChunks.push(inner.trim());
    }
    return '';
  });

  // Handle unclosed <think> / <thought> during live streaming
  const openMatch = remaining.match(/<(?:think|thought)>([\s\S]*)$/i);
  if (openMatch) {
    isInsideThink = true;
    const partialThink = openMatch[1];
    if (partialThink.trim()) {
      thinkChunks.push(partialThink.trim());
    }
    remaining = remaining.slice(0, openMatch.index ?? 0);
  }

  return {
    thinking: thinkChunks.join('\n\n').trim(),
    content: remaining.trim(),
    isInsideThink,
  };
}

const OFFICIAL_KEY_REQUIRED_HOSTS = new Set([
  'api.openai.com',
  'api.deepseek.com',
  'api.siliconflow.cn',
  'generativelanguage.googleapis.com',
]);

/**
 * Normalize user-entered Base URLs so inputs like "localhost:11434", "127.0.0.1:8000/v1",
 * or "api.example.com/v1/" become valid normalized URLs without trailing slashes.
 */
export function normalizeBaseUrl(rawBaseUrl: string): string {
  const trimmed = rawBaseUrl.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed.replace(/\/+$/, '');
  }
  const lower = trimmed.toLowerCase();
  const looksLocal =
    lower.startsWith('localhost') ||
    lower.startsWith('127.') ||
    lower.startsWith('0.0.0.0') ||
    lower.startsWith('[::1]') ||
    lower.startsWith('10.') ||
    lower.startsWith('192.168.') ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(lower);
  const scheme = looksLocal ? 'http://' : 'https://';
  return `${scheme}${trimmed}`.replace(/\/+$/, '');
}

/**
 * Browser-safe check for loopback / private LAN endpoints that can only be reached
 * directly from the user's own browser (never from a remote cloud server).
 */
export function isLocalOrPrivateUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(normalizeBaseUrl(rawUrl));
    const host = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.localhost') ||
      host.endsWith('.internal')
    ) {
      return true;
    }
    if (/^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) || /^169\.254\./.test(host)) {
      return true;
    }
    if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Check whether user has configured a usable client-side endpoint.
 * Never blocks custom/local/relay URLs that intentionally omit an API key.
 */
export function isAIConfigReady(config: AIConfig): boolean {
  const normalized = normalizeBaseUrl(config.baseUrl);
  if (!normalized || !config.model.trim()) return false;
  try {
    const host = new URL(normalized).hostname.toLowerCase();
    if (OFFICIAL_KEY_REQUIRED_HOSTS.has(host) && !config.apiKey.trim()) {
      return false;
    }
  } catch {
    return false;
  }
  return true;
}

/**
 * Build OpenAI-compatible chat/completions URL cleanly.
 * - Bare origins like "http://localhost:11434" or "https://relay.example.com" -> ".../v1/chat/completions"
 * - Versioned prefixes like ".../v1", ".../api/v3", ".../v1beta/openai" -> ".../chat/completions"
 * - Full endpoints ending in "/chat/completions" or "/api/chat" are preserved as-is.
 */
export function buildOpenAIChatUrl(baseUrl: string): string {
  const cleaned = normalizeBaseUrl(baseUrl);
  if (!cleaned) return '';
  if (/\/(?:chat\/completions|api\/chat|responses)$/i.test(cleaned)) {
    return cleaned;
  }
  const withoutModels = cleaned.replace(/\/models$/i, '');
  try {
    const parsed = new URL(withoutModels);
    const pathname = parsed.pathname.replace(/\/+$/, '');
    if (!pathname) {
      return `${parsed.origin}/v1/chat/completions`;
    }
    return `${parsed.origin}${pathname}/chat/completions`;
  } catch {
    return `${withoutModels}/chat/completions`;
  }
}

/**
 * Alternate OpenAI chat URL used as automatic fallback when the primary path returns HTTP 404.
 */
export function buildAlternateOpenAIChatUrl(primaryUrl: string): string | null {
  if (/\/v1\/chat\/completions$/i.test(primaryUrl)) {
    return primaryUrl.replace(/\/v1\/chat\/completions$/i, '/chat/completions');
  }
  if (/\/chat\/completions$/i.test(primaryUrl) && !/\/v\d[^/]*\/chat\/completions$/i.test(primaryUrl)) {
    return primaryUrl.replace(/\/chat\/completions$/i, '/v1/chat/completions');
  }
  return null;
}

/**
 * Build OpenAI-compatible /models URL from a Base URL (or full chat/completions URL).
 */
export function buildOpenAIModelsUrl(baseUrl: string): string {
  const cleaned = normalizeBaseUrl(baseUrl)
    .replace(/\/chat\/completions$/i, '')
    .replace(/\/api\/chat$/i, '')
    .replace(/\/responses$/i, '');
  if (!cleaned) return '';
  if (/\/models$/i.test(cleaned)) return cleaned;
  try {
    const parsed = new URL(cleaned);
    const pathname = parsed.pathname.replace(/\/+$/, '');
    if (!pathname) {
      return `${parsed.origin}/v1/models`;
    }
    return `${parsed.origin}${pathname}/models`;
  } catch {
    return `${cleaned}/models`;
  }
}

/**
 * Build Ollama native /api/tags URL as fallback when /v1/models is unavailable.
 */
export function buildOllamaTagsUrl(baseUrl: string): string {
  const cleaned = normalizeBaseUrl(baseUrl)
    .replace(/\/chat\/completions$/i, '')
    .replace(/\/api\/chat$/i, '')
    .replace(/\/models$/i, '')
    .replace(/\/v1$/i, '');
  return `${cleaned}/api/tags`;
}

/**
 * Build Gemini native REST SSE streaming URL.
 */
export function buildGeminiStreamUrl(baseUrl: string, model: string, apiKey: string): string {
  const cleaned = normalizeBaseUrl(baseUrl);
  const safeModel = encodeURIComponent(model.trim().replace(/^models\//, ''));
  const safeKey = encodeURIComponent(apiKey.trim());
  const base = `${cleaned}/models/${safeModel}:streamGenerateContent?alt=sse`;
  return safeKey ? `${base}&key=${safeKey}` : base;
}

/**
 * Build Gemini native REST models list URL.
 */
export function buildGeminiModelsUrl(baseUrl: string, apiKey: string): string {
  const cleaned = normalizeBaseUrl(baseUrl);
  const safeKey = encodeURIComponent(apiKey.trim());
  return safeKey ? `${cleaned}/models?key=${safeKey}` : `${cleaned}/models`;
}

/**
 * Format actionable Chinese diagnostics when browser fetch fails for a curl-working API.
 */
export function formatNetworkFailureMessage(targetUrl: string, mode: AIConnectionMode, rawError: unknown): string {
  const isAbort = rawError instanceof DOMException && rawError.name === 'AbortError';
  if (isAbort) {
    return `请求超时或已取消（目标地址：${targetUrl}）。`;
  }

  const localTarget = isLocalOrPrivateUrl(targetUrl);
  const isHttpsPage = typeof window !== 'undefined' && window.location?.protocol === 'https:';
  const isHttpTarget = /^http:\/\//i.test(targetUrl);

  if (localTarget) {
    if (isHttpsPage && isHttpTarget && !/\/\/(?:localhost|127\.0\.0\.1|\[::1\])/i.test(targetUrl)) {
      return `浏览器拦截了混合内容请求（当前页面为 HTTPS，无法直接访问局域网 HTTP 地址 ${targetUrl}）。请改用 localhost/127.0.0.1 端口转发，或为内网接口启用 HTTPS。`;
    }
    return `浏览器直连本机接口失败（${targetUrl}）。本地 curl 能通但浏览器不通通常是 CORS 或 Chrome 本地网络访问（PNA）被拦截：Ollama 请设 OLLAMA_ORIGINS="*" 重启；LM Studio 请在 Server 中开启 CORS；vLLM 请加 --allowed-origins "*"，或检查 Chrome 地址栏是否拦截了本地网络权限。`;
  }

  if (mode === 'direct-only') {
    return `浏览器直连被拦截（${targetUrl}），大概率是该接口未返回 CORS 跨域头（curl 不检查 CORS）。请将下方「请求通道」切换为「直连优先」或「同源转发」后重试。`;
  }

  const msg = rawError instanceof Error ? rawError.message : String(rawError);
  return `无法访问接口 ${targetUrl}：${msg}`;
}

export type ResolvedTransport = 'direct' | 'proxy';

async function fetchViaSameOriginProxy(
  targetUrl: string,
  method: 'GET' | 'POST',
  headers: Record<string, string>,
  body?: unknown,
  signal?: AbortSignal,
): Promise<Response> {
  return fetch('/api/ai-proxy', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'infosci-workbench',
    },
    signal,
    body: JSON.stringify({
      url: targetUrl,
      method,
      headers,
      body,
    }),
  });
}

/**
 * Local-first fetch transport:
 * - Always tries browser-direct fetch first in 'direct-first' mode.
 * - Falls back to same-origin /api/ai-proxy ONLY when a public non-local API is blocked by browser CORS/Mixed Content.
 * - Never sends local/private URLs to the server proxy (because only the user's browser can reach localhost).
 */
async function fetchWithTransport(
  targetUrl: string,
  options: {
    method: 'GET' | 'POST';
    headers?: Record<string, string>;
    body?: unknown;
    signal?: AbortSignal;
    connectionMode?: AIConnectionMode;
  },
): Promise<{ response: Response; transport: ResolvedTransport }> {
  const mode: AIConnectionMode = options.connectionMode ?? 'direct-first';
  const headers = options.headers ?? {};
  const canUseProxy = typeof window !== 'undefined' && !isLocalOrPrivateUrl(targetUrl);

  if (mode === 'proxy' && canUseProxy) {
    const response = await fetchViaSameOriginProxy(
      targetUrl,
      options.method,
      headers,
      options.body,
      options.signal,
    );
    return { response, transport: 'proxy' };
  }

  try {
    const response = await fetch(targetUrl, {
      method: options.method,
      headers,
      signal: options.signal,
      body:
        options.method === 'POST' && options.body !== undefined
          ? typeof options.body === 'string'
            ? options.body
            : JSON.stringify(options.body)
          : undefined,
    });
    return { response, transport: 'direct' };
  } catch (directErr) {
    const isAbort = directErr instanceof DOMException && directErr.name === 'AbortError';
    if (!isAbort && mode === 'direct-first' && canUseProxy) {
      try {
        const proxyResponse = await fetchViaSameOriginProxy(
          targetUrl,
          options.method,
          headers,
          options.body,
          options.signal,
        );
        return { response: proxyResponse, transport: 'proxy' };
      } catch (proxyErr) {
        throw new Error(formatNetworkFailureMessage(targetUrl, mode, proxyErr));
      }
    }
    throw new Error(formatNetworkFailureMessage(targetUrl, mode, directErr));
  }
}

/**
 * Pure parser for model list responses across OpenAI, Ollama (/api/tags), and Gemini REST formats.
 */
export function parseModelsResponse(
  protocol: 'openai' | 'gemini',
  payload: unknown,
): AIModelOption[] {
  if (!payload || typeof payload !== 'object') return [];
  const obj = payload as Record<string, unknown>;
  const seen = new Set<string>();
  const results: AIModelOption[] = [];

  const pushModel = (id: string, label?: string, ownedBy?: string) => {
    const cleanId = id.trim();
    if (!cleanId || seen.has(cleanId)) return;
    seen.add(cleanId);
    results.push({ id: cleanId, label: label?.trim() || undefined, ownedBy: ownedBy?.trim() || undefined });
  };

  if (protocol === 'gemini' && Array.isArray(obj.models)) {
    for (const item of obj.models) {
      if (!item || typeof item !== 'object') continue;
      const m = item as Record<string, unknown>;
      const methods = Array.isArray(m.supportedGenerationMethods)
        ? m.supportedGenerationMethods.map(String)
        : [];
      if (methods.length > 0 && !methods.includes('generateContent')) continue;
      const rawName = typeof m.name === 'string' ? m.name : '';
      const id = rawName.replace(/^models\//, '');
      const display = typeof m.displayName === 'string' ? m.displayName : undefined;
      pushModel(id, display, 'Google');
    }
    return results.sort((a, b) => a.id.localeCompare(b.id));
  }

  // OpenAI standard: { data: [{ id, owned_by }] }
  if (Array.isArray(obj.data)) {
    for (const item of obj.data) {
      if (!item || typeof item !== 'object') continue;
      const m = item as Record<string, unknown>;
      if (typeof m.id === 'string') {
        pushModel(m.id, undefined, typeof m.owned_by === 'string' ? m.owned_by : undefined);
      }
    }
  }

  // Some relays return a raw top-level array of model objects
  if (results.length === 0 && Array.isArray(payload)) {
    for (const item of payload) {
      if (typeof item === 'string') {
        pushModel(item);
      } else if (item && typeof item === 'object') {
        const m = item as Record<string, unknown>;
        const id = typeof m.id === 'string' ? m.id : typeof m.name === 'string' ? m.name : '';
        pushModel(id);
      }
    }
  }

  // Ollama native /api/tags: { models: [{ name, model }] }
  if (results.length === 0 && Array.isArray(obj.models)) {
    for (const item of obj.models) {
      if (!item || typeof item !== 'object') continue;
      const m = item as Record<string, unknown>;
      const id = typeof m.name === 'string' ? m.name : typeof m.model === 'string' ? m.model : '';
      pushModel(id, undefined, 'Ollama');
    }
  }

  return results.sort((a, b) => a.id.localeCompare(b.id));
}

/**
 * Browser-direct (with optional CORS-safe same-origin fallback) model discovery.
 */
export async function fetchAvailableModels(
  config: Pick<AIConfig, 'preset' | 'protocol' | 'baseUrl' | 'apiKey' | 'connectionMode'>,
): Promise<{
  ok: boolean;
  models: AIModelOption[];
  sourceUrl: string;
  transport?: ResolvedTransport;
  message: string;
}> {
  const baseUrl = normalizeBaseUrl(config.baseUrl);
  if (!baseUrl) {
    return { ok: false, models: [], sourceUrl: '', message: '请先填写 Base URL 接口地址。' };
  }

  if (config.protocol === 'gemini' && !config.apiKey.trim()) {
    return {
      ok: false,
      models: [],
      sourceUrl: '',
      message: '请先填写 Gemini API Key，再尝试获取模型列表。',
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);
  const mode = config.connectionMode ?? 'direct-first';

  try {
    if (config.protocol === 'gemini') {
      const url = buildGeminiModelsUrl(baseUrl, config.apiKey);
      const { response: res, transport } = await fetchWithTransport(url, {
        method: 'GET',
        headers: config.apiKey.trim() ? { 'x-goog-api-key': config.apiKey.trim() } : {},
        signal: controller.signal,
        connectionMode: mode,
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        return {
          ok: false,
          models: [],
          sourceUrl: url,
          transport,
          message: `Gemini 模型接口返回 ${res.status}：${text.slice(0, 160) || res.statusText}`,
        };
      }
      const json = await res.json();
      const models = parseModelsResponse('gemini', json);
      const viaLabel = transport === 'proxy' ? '（通过同源跨域转发）' : '（浏览器本地直连）';
      return {
        ok: models.length > 0,
        models,
        sourceUrl: url,
        transport,
        message:
          models.length > 0
            ? `已获取 ${models.length} 个可用 Gemini 模型${viaLabel}，可直接下拉选择。`
            : '接口连通，但未返回支持文本生成的模型，可手动输入模型 ID。',
      };
    }

    const headers: Record<string, string> = {};
    if (config.apiKey.trim()) {
      headers.Authorization = `Bearer ${config.apiKey.trim()}`;
    }

    const primaryUrl = buildOpenAIModelsUrl(baseUrl);
    const candidateUrls = [primaryUrl];
    if (/\/v1\/models$/i.test(primaryUrl)) {
      candidateUrls.push(primaryUrl.replace(/\/v1\/models$/i, '/models'));
    } else if (/\/models$/i.test(primaryUrl)) {
      candidateUrls.push(primaryUrl.replace(/\/models$/i, '/v1/models'));
    }

    let lastError: string | null = null;
    for (const candidateUrl of candidateUrls) {
      try {
        const { response: res, transport } = await fetchWithTransport(candidateUrl, {
          method: 'GET',
          headers,
          signal: controller.signal,
          connectionMode: mode,
        });
        if (res.ok) {
          const json = await res.json();
          const models = parseModelsResponse('openai', json);
          if (models.length > 0) {
            const viaLabel = transport === 'proxy' ? '（通过同源跨域转发）' : '（浏览器本地直连）';
            return {
              ok: true,
              models,
              sourceUrl: candidateUrl,
              transport,
              message: `已获取 ${models.length} 个可用模型${viaLabel}，可直接选择。`,
            };
          }
        } else if (res.status === 401 || res.status === 403) {
          return {
            ok: false,
            models: [],
            sourceUrl: candidateUrl,
            transport,
            message: `鉴权失败（HTTP ${res.status}），请检查 API Key 是否正确填写。`,
          };
        } else if (res.status !== 404) {
          const text = await res.text().catch(() => '');
          lastError = `HTTP ${res.status}（${candidateUrl}）：${text.slice(0, 140) || res.statusText}`;
        }
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
        // If first URL failed with a network/CORS error (not 404), don't waste time retrying alternate path unless Ollama
        if (config.preset !== 'ollama' && !baseUrl.includes('11434')) {
          break;
        }
      }
    }

    if (config.preset === 'ollama' || baseUrl.includes('11434')) {
      const ollamaUrl = buildOllamaTagsUrl(baseUrl);
      const { response: res, transport } = await fetchWithTransport(ollamaUrl, {
        method: 'GET',
        signal: controller.signal,
        connectionMode: mode,
      });
      if (res.ok) {
        const json = await res.json();
        const models = parseModelsResponse('openai', json);
        return {
          ok: models.length > 0,
          models,
          sourceUrl: ollamaUrl,
          transport,
          message:
            models.length > 0
              ? `已从本机 Ollama 获取 ${models.length} 个已拉取模型。`
              : '已连上本机 Ollama，但尚未拉取任何模型（可运行 ollama pull deepseek-r1:8b）。',
        };
      }
    }

    return {
      ok: false,
      models: [],
      sourceUrl: primaryUrl,
      message:
        lastError ??
        '未能从该接口读取到模型列表（部分中转站会关闭 /models 端点），你仍可直接手动填写模型名称。',
    };
  } catch (err) {
    return {
      ok: false,
      models: [],
      sourceUrl: baseUrl,
      message: err instanceof Error ? err.message : String(err),
    };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Pure OpenAI-compatible payload builder wiring thinkingEffort, temperature, stream flags,
 * and multimodal Vision image_url content blocks cleanly.
 */
export function buildOpenAIRequestBody(
  config: AIConfig,
  messages: ChatMessageInput[],
  includeReasoningEffort: boolean = true,
  options?: { includeTemperature?: boolean; stream?: boolean },
): Record<string, unknown> {
  const includeTemperature = options?.includeTemperature ?? true;
  const stream = options?.stream ?? true;

  const formattedMessages = messages.map((msg) => {
    const textAttachments = (msg.attachments ?? []).filter((a) => a.kind === 'text');
    const pdfAttachments = (msg.attachments ?? []).filter((a) => a.kind === 'pdf' && Boolean(a.dataUrl));
    const textAttachmentBlock = formatAttachmentsForPrompt(textAttachments);
    const combinedText = [msg.content.trim(), textAttachmentBlock].filter(Boolean).join('\n\n');

    if ((msg.images && msg.images.length > 0) || pdfAttachments.length > 0) {
      const parts: Record<string, unknown>[] = [];
      if (combinedText) {
        parts.push({ type: 'text', text: combinedText });
      }
      for (const img of msg.images ?? []) {
        parts.push({
          type: 'image_url',
          image_url: { url: img.dataUrl },
        });
      }
      for (const pdf of pdfAttachments) {
        parts.push({
          type: 'file',
          file: {
            filename: pdf.name,
            file_data: pdf.dataUrl,
          },
        });
      }
      return { role: msg.role, content: parts };
    }
    return { role: msg.role, content: combinedText || msg.content };
  });

  const body: Record<string, unknown> = {
    model: config.model.trim(),
    messages: formattedMessages,
    stream,
  };

  if (includeTemperature) {
    body.temperature = config.temperature;
  }

  if (includeReasoningEffort && config.thinkingEffort && config.thinkingEffort !== 'default') {
    if (config.thinkingEffort === 'off') {
      body.reasoning_effort = 'none';
    } else {
      body.reasoning_effort = config.thinkingEffort;
    }
  }

  return body;
}

/**
 * Pure Gemini REST payload builder wiring thinkingEffort and multimodal inlineData image/PDF parts.
 */
export function buildGeminiRequestBody(
  config: AIConfig,
  messages: ChatMessageInput[],
): Record<string, unknown> {
  const systemMsg = messages.find((m) => m.role === 'system')?.content;
  const contents = messages
    .filter((m) => m.role !== 'system')
    .map((m) => {
      const parts: Record<string, unknown>[] = [];
      const textAttachments = (m.attachments ?? []).filter((a) => a.kind === 'text');
      const pdfAttachments = (m.attachments ?? []).filter((a) => a.kind === 'pdf' && Boolean(a.dataUrl));
      const textAttachmentBlock = formatAttachmentsForPrompt(textAttachments);
      const combinedText = [m.content.trim(), textAttachmentBlock].filter(Boolean).join('\n\n');

      if (combinedText) {
        parts.push({ text: combinedText });
      }
      if (m.images && m.images.length > 0) {
        for (const img of m.images) {
          const parsed = parseDataUrl(img.dataUrl);
          if (parsed) {
            parts.push({
              inlineData: {
                mimeType: parsed.mimeType,
                data: parsed.base64,
              },
            });
          }
        }
      }
      for (const pdf of pdfAttachments) {
        const parsed = parseDataUrl(pdf.dataUrl!);
        if (parsed) {
          parts.push({
            inlineData: {
              mimeType: parsed.mimeType,
              data: parsed.base64,
            },
          });
        }
      }
      if (parts.length === 0) {
        parts.push({ text: '' });
      }
      return {
        role: m.role === 'assistant' ? 'model' : 'user',
        parts,
      };
    });

  const generationConfig: Record<string, unknown> = {
    temperature: config.temperature,
  };

  if (config.thinkingEffort && config.thinkingEffort !== 'default') {
    const budgetMap: Record<Exclude<ThinkingEffort, 'default'>, number> = {
      off: 0,
      low: 1024,
      medium: 4096,
      high: 12288,
    };
    const budget = budgetMap[config.thinkingEffort];
    generationConfig.thinkingConfig =
      budget === 0
        ? { thinkingBudget: 0 }
        : { thinkingBudget: budget, includeThoughts: true };
  }

  const body: Record<string, unknown> = {
    contents,
    generationConfig,
  };
  if (systemMsg) {
    body.systemInstruction = { parts: [{ text: systemMsg }] };
  }
  return body;
}

function extractTextField(value: unknown): string {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    return value
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object') {
          const obj = part as Record<string, unknown>;
          if (typeof obj.text === 'string') return obj.text;
          if (typeof obj.content === 'string') return obj.content;
        }
        return '';
      })
      .join('');
  }
  return '';
}

/**
 * Pure extractor for OpenAI / Ollama / Relay non-streaming JSON payloads (including HTTP 200 error objects).
 */
export function extractOpenAINonStreamResult(payload: unknown): {
  content: string;
  thinking: string;
  errorMessage?: string;
} {
  if (!payload || typeof payload !== 'object') {
    return { content: '', thinking: '' };
  }
  const obj = payload as Record<string, unknown>;

  if (obj.error) {
    const errObj = obj.error as Record<string, unknown> | string;
    const msg =
      typeof errObj === 'string'
        ? errObj
        : typeof errObj?.message === 'string'
          ? errObj.message
          : JSON.stringify(errObj).slice(0, 220);
    return { content: '', thinking: '', errorMessage: msg };
  }

  // Standard OpenAI Chat Completions: { choices: [{ message: { content, reasoning_content } }] }
  const choices = Array.isArray(obj.choices) ? obj.choices : [];
  if (choices.length > 0 && choices[0] && typeof choices[0] === 'object') {
    const choice = choices[0] as Record<string, unknown>;
    const msg = (choice.message ?? choice.delta ?? choice) as Record<string, unknown>;
    const rawContent = extractTextField(msg.content) || extractTextField(choice.text);
    const externalReasoning =
      extractTextField(msg.reasoning_content) ||
      extractTextField(msg.reasoning) ||
      extractTextField(msg.thinking);
    const parsed = parseThinkingContent(rawContent, externalReasoning);
    return { content: parsed.content, thinking: parsed.thinking };
  }

  // Ollama native /api/chat JSON: { message: { content, thinking } }
  if (obj.message && typeof obj.message === 'object') {
    const msg = obj.message as Record<string, unknown>;
    const parsed = parseThinkingContent(
      extractTextField(msg.content),
      extractTextField(msg.thinking) || extractTextField(msg.reasoning_content),
    );
    return { content: parsed.content, thinking: parsed.thinking };
  }

  // OpenAI Responses API: { output_text }
  if (typeof obj.output_text === 'string') {
    const parsed = parseThinkingContent(obj.output_text, '');
    return { content: parsed.content, thinking: parsed.thinking };
  }

  return { content: '', thinking: '' };
}

/**
 * Pure parser for a full raw response body (SSE, NDJSON, or plain JSON even without application/json header).
 */
export function parseOpenAIRawBody(rawText: string): {
  content: string;
  thinking: string;
  errorMessage?: string;
} {
  const trimmed = rawText.trim();
  if (!trimmed) return { content: '', thinking: '' };

  if (trimmed.startsWith('{') && !trimmed.includes('\ndata:')) {
    try {
      const json = JSON.parse(trimmed);
      return extractOpenAINonStreamResult(json);
    } catch {
      // Might be NDJSON — fall through to line parser
    }
  }

  let rawContent = '';
  let externalReasoning = '';
  const lines = trimmed.split(/\r?\n/);

  for (const line of lines) {
    const clean = line.trim();
    if (!clean) continue;
    const payloadStr = clean.startsWith('data:') ? clean.slice(5).trim() : clean;
    if (!payloadStr || payloadStr === '[DONE]') continue;
    if (!payloadStr.startsWith('{')) continue;

    try {
      const chunk = JSON.parse(payloadStr) as Record<string, unknown>;
      if (chunk.error) {
        const extracted = extractOpenAINonStreamResult(chunk);
        if (extracted.errorMessage) return extracted;
      }
      const choices = Array.isArray(chunk.choices) ? chunk.choices : [];
      if (choices.length > 0 && choices[0] && typeof choices[0] === 'object') {
        const choice = choices[0] as Record<string, unknown>;
        const delta = (choice.delta ?? choice.message) as Record<string, unknown> | undefined;
        if (delta) {
          externalReasoning +=
            extractTextField(delta.reasoning_content) ||
            extractTextField(delta.reasoning) ||
            extractTextField(delta.thinking);
          rawContent += extractTextField(delta.content);
        }
      } else if (chunk.message && typeof chunk.message === 'object') {
        const msg = chunk.message as Record<string, unknown>;
        externalReasoning += extractTextField(msg.thinking) || extractTextField(msg.reasoning_content);
        rawContent += extractTextField(msg.content);
      }
    } catch {
      // Ignore partial / non-JSON lines
    }
  }

  const parsed = parseThinkingContent(rawContent, externalReasoning);
  return { content: parsed.content, thinking: parsed.thinking };
}

export interface StreamCallbacks {
  onUpdate: (partial: { content: string; thinking: string; isInsideThink: boolean }) => void;
  signal?: AbortSignal;
}

/**
 * Local-first streaming AI call (with automatic same-origin CORS fallback for public APIs when enabled).
 */
export async function streamAIChat(
  config: AIConfig,
  messages: ChatMessageInput[],
  callbacks: StreamCallbacks,
): Promise<{ content: string; thinking: string; transport?: ResolvedTransport; resolvedUrl?: string }> {
  if (!isAIConfigReady(config)) {
    throw new Error('请先在右上角「AI 接口配置」中填写模型地址、模型名称（官方云端接口还需填写 API Key）。');
  }

  if (config.protocol === 'gemini') {
    return streamGeminiDirect(config, messages, callbacks);
  }
  return streamOpenAIDirect(config, messages, callbacks);
}

async function consumeOpenAIResponse(
  response: Response,
  callbacks: StreamCallbacks,
): Promise<{ content: string; thinking: string }> {
  const contentType = (response.headers.get('content-type') || '').toLowerCase();

  // Fast path for non-streaming JSON responses
  if (contentType.includes('application/json') || !response.body) {
    const rawText = await response.text();
    const extracted = parseOpenAIRawBody(rawText);
    if (extracted.errorMessage) {
      throw new Error(`接口返回错误：${extracted.errorMessage}`);
    }
    callbacks.onUpdate({ content: extracted.content, thinking: extracted.thinking, isInsideThink: false });
    return { content: extracted.content, thinking: extracted.thinking };
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let fullRawText = '';
  let rawContent = '';
  let externalReasoning = '';
  let sawStructuredStreamEvent = false;

  const processLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    const isSse = trimmed.startsWith('data:');
    const dataStr = isSse ? trimmed.slice(5).trim() : trimmed;
    if (!dataStr || dataStr === '[DONE]' || !dataStr.startsWith('{')) return;

    try {
      const parsedChunk = JSON.parse(dataStr) as Record<string, unknown>;
      if (parsedChunk.error) {
        const errExtracted = extractOpenAINonStreamResult(parsedChunk);
        if (errExtracted.errorMessage) {
          throw new Error(`接口返回错误：${errExtracted.errorMessage}`);
        }
      }
      const choices = Array.isArray(parsedChunk.choices) ? parsedChunk.choices : [];
      if (choices.length > 0 && choices[0] && typeof choices[0] === 'object') {
        const choice = choices[0] as Record<string, unknown>;
        const delta = (choice.delta ?? choice.message) as Record<string, unknown> | undefined;
        if (delta) {
          sawStructuredStreamEvent = true;
          const rPiece =
            extractTextField(delta.reasoning_content) ||
            extractTextField(delta.reasoning) ||
            extractTextField(delta.thinking);
          const cPiece = extractTextField(delta.content);
          if (rPiece) externalReasoning += rPiece;
          if (cPiece) rawContent += cPiece;
          callbacks.onUpdate(parseThinkingContent(rawContent, externalReasoning));
        }
      } else if (parsedChunk.message && typeof parsedChunk.message === 'object') {
        sawStructuredStreamEvent = true;
        const msg = parsedChunk.message as Record<string, unknown>;
        const rPiece = extractTextField(msg.thinking) || extractTextField(msg.reasoning_content);
        const cPiece = extractTextField(msg.content);
        if (rPiece) externalReasoning += rPiece;
        if (cPiece) rawContent += cPiece;
        callbacks.onUpdate(parseThinkingContent(rawContent, externalReasoning));
      }
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('接口返回错误：')) {
        throw err;
      }
      // Ignore incomplete JSON line
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const chunkText = decoder.decode(value, { stream: true });
    fullRawText += chunkText;
    buffer += chunkText;

    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      processLine(line);
    }
  }

  // Flush remaining decoded text & final unterminated line
  const tail = decoder.decode();
  if (tail) {
    fullRawText += tail;
    buffer += tail;
  }
  if (buffer.trim()) {
    processLine(buffer);
  }

  if (!sawStructuredStreamEvent && fullRawText.trim()) {
    const fallback = parseOpenAIRawBody(fullRawText);
    if (fallback.errorMessage) {
      throw new Error(`接口返回错误：${fallback.errorMessage}`);
    }
    callbacks.onUpdate({ content: fallback.content, thinking: fallback.thinking, isInsideThink: false });
    return { content: fallback.content, thinking: fallback.thinking };
  }

  const finalParsed = parseThinkingContent(rawContent, externalReasoning);
  callbacks.onUpdate({ ...finalParsed, isInsideThink: false });
  return { content: finalParsed.content, thinking: finalParsed.thinking };
}

async function streamOpenAIDirect(
  config: AIConfig,
  messages: ChatMessageInput[],
  callbacks: StreamCallbacks,
): Promise<{ content: string; thinking: string; transport: ResolvedTransport; resolvedUrl: string }> {
  let url = buildOpenAIChatUrl(config.baseUrl);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (config.apiKey.trim()) {
    headers.Authorization = `Bearer ${config.apiKey.trim()}`;
  }

  let includeReasoning = Boolean(config.thinkingEffort && config.thinkingEffort !== 'default');
  let includeTemperature = true;
  let streamFlag = true;
  let triedAlternateUrl = false;
  let attempt = 0;

  while (attempt < 4) {
    attempt += 1;
    const payload = buildOpenAIRequestBody(config, messages, includeReasoning, {
      includeTemperature,
      stream: streamFlag,
    });

    const { response, transport } = await fetchWithTransport(url, {
      method: 'POST',
      headers,
      body: payload,
      signal: callbacks.signal,
      connectionMode: config.connectionMode,
    });

    if (response.ok) {
      const parsed = await consumeOpenAIResponse(response, callbacks);
      // If streaming returned completely empty output (e.g. relay stripped SSE), retry once non-streaming
      if (!parsed.content && !parsed.thinking && streamFlag) {
        streamFlag = false;
        continue;
      }
      return { ...parsed, transport, resolvedUrl: url };
    }

    const errText = await response.text().catch(() => '');

    // Automatic 404 fallback between /v1/chat/completions and /chat/completions
    if (response.status === 404 && !triedAlternateUrl) {
      const altUrl = buildAlternateOpenAIChatUrl(url);
      if (altUrl) {
        triedAlternateUrl = true;
        url = altUrl;
        continue;
      }
    }

    // Automatic HTTP 400 / 422 parameter downgrade for strict relays & reasoning models
    if (response.status === 400 || response.status === 422) {
      if (includeReasoning && /reasoning_effort|unknown|unrecognized|unsupported|extra_forbidden/i.test(errText)) {
        includeReasoning = false;
        continue;
      }
      if (includeTemperature && /temperature/i.test(errText)) {
        includeTemperature = false;
        continue;
      }
      if (streamFlag && /stream/i.test(errText)) {
        streamFlag = false;
        continue;
      }
    }

    throw new Error(`接口返回 ${response.status}（${url}）：${errText.slice(0, 220) || response.statusText}`);
  }

  throw new Error(`多次重试后仍无法从接口获取有效回复（${url}）。`);
}

async function streamGeminiDirect(
  config: AIConfig,
  messages: ChatMessageInput[],
  callbacks: StreamCallbacks,
): Promise<{ content: string; thinking: string; transport: ResolvedTransport; resolvedUrl: string }> {
  const url = buildGeminiStreamUrl(config.baseUrl, config.model, config.apiKey);
  const body = buildGeminiRequestBody(config, messages);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (config.apiKey.trim()) {
    headers['x-goog-api-key'] = config.apiKey.trim();
  }

  const { response, transport } = await fetchWithTransport(url, {
    method: 'POST',
    headers,
    signal: callbacks.signal,
    body,
    connectionMode: config.connectionMode,
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Gemini 接口返回 ${response.status}：${errText.slice(0, 220) || response.statusText}`);
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('application/json') || !response.body) {
    const json = await response.json();
    const list = Array.isArray(json) ? json : [json];
    let rawContent = '';
    let externalReasoning = '';
    for (const chunk of list) {
      const parts = chunk?.candidates?.[0]?.content?.parts ?? [];
      for (const part of parts) {
        if (typeof part.text !== 'string') continue;
        if (part.thought) externalReasoning += part.text;
        else rawContent += part.text;
      }
    }
    const finalParsed = parseThinkingContent(rawContent, externalReasoning);
    callbacks.onUpdate({ ...finalParsed, isInsideThink: false });
    return { content: finalParsed.content, thinking: finalParsed.thinking, transport, resolvedUrl: url };
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let rawContent = '';
  let externalReasoning = '';

  const processGeminiLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data:')) return;
    const dataStr = trimmed.slice(5).trim();
    if (!dataStr || dataStr === '[DONE]') return;
    try {
      const chunk = JSON.parse(dataStr);
      const parts = chunk?.candidates?.[0]?.content?.parts ?? [];
      for (const part of parts) {
        if (typeof part.text !== 'string') continue;
        if (part.thought) {
          externalReasoning += part.text;
        } else {
          rawContent += part.text;
        }
      }
      callbacks.onUpdate(parseThinkingContent(rawContent, externalReasoning));
    } catch {
      // Ignore partial chunk
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      processGeminiLine(line);
    }
  }

  const tail = decoder.decode();
  if (tail) buffer += tail;
  if (buffer.trim()) processGeminiLine(buffer);

  const finalParsed = parseThinkingContent(rawContent, externalReasoning);
  callbacks.onUpdate({ ...finalParsed, isInsideThink: false });
  return { content: finalParsed.content, thinking: finalParsed.thinking, transport, resolvedUrl: url };
}

/**
 * Test connectivity directly from user's browser (or via CORS-safe same-origin relay if configured).
 */
export async function testAIConnection(
  config: AIConfig,
): Promise<{
  ok: boolean;
  detail: string;
  latencyMs: number;
  transport?: ResolvedTransport;
  resolvedUrl?: string;
}> {
  const start = Date.now();
  try {
    const res = await streamAIChat(
      config,
      [
        { role: 'system', content: '你是一个连通性测试助手，请只回复 OK。' },
        { role: 'user', content: 'Reply OK' },
      ],
      { onUpdate: () => {} },
    );
    const latencyMs = Date.now() - start;
    const via = res.transport === 'proxy' ? '同源跨域转发成功' : '浏览器本地直连成功';
    return {
      ok: true,
      detail: `${via}（模型响应：“${res.content.slice(0, 24) || 'OK'}”）`,
      latencyMs,
      transport: res.transport,
      resolvedUrl: res.resolvedUrl,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      detail: msg,
      latencyMs: Date.now() - start,
    };
  }
}

function restoreLatexControlEscapes(text: string): string {
  // When an LLM writes single-backslash LaTeX inside JSON (e.g. "\frac", "\text", "\beta", "\right"),
  // JSON.parse converts \f, \t, \b, \r into ASCII control chars; restore them before KaTeX rendering.
  return text
    .replace(/\f(?=[a-zA-Z])/g, '\\f')
    .replace(/\t(?=(?:ext|imes|heta|au|o\b|op|ilde|riangle|an\b|anh\b))/g, '\\t')
    .replace(/\x08(?=[a-zA-Z])/g, '\\b')
    .replace(/\r(?=(?:ight|ho|m\b|angle|ceil|floor|vert|brace))/g, '\\r');
}

function parseLenientGradeJson(jsonSlice: string): Record<string, unknown> | null {
  try {
    return JSON.parse(jsonSlice) as Record<string, unknown>;
  } catch {
    // Repair unescaped single LaTeX backslashes like "\log", "\sum", "\left" that are invalid JSON escapes
    const repaired = jsonSlice.replace(/\\(?!["\\/bfnrtu])/g, '\\\\');
    try {
      return JSON.parse(repaired) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
}

/**
 * Parse structured JSON grading result returned by an LLM (resilient to code fences,
 * single-backslash LaTeX commands inside JSON, and extra prose).
 */
export function parseAIGradeResponse(rawContent: string, thinking?: string): AIGradeResult {
  const jsonFenceMatch = rawContent.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = jsonFenceMatch ? jsonFenceMatch[1] : rawContent;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');

  if (firstBrace !== -1 && lastBrace > firstBrace) {
    const parsed = parseLenientGradeJson(candidate.slice(firstBrace, lastBrace + 1));
    if (parsed) {
      const score = Math.max(0, Math.min(100, Number(parsed.score ?? 60)));
      const cleanStr = (v: unknown, fallback: string = '') =>
        restoreLatexControlEscapes(String(v ?? fallback));
      return {
        score,
        passed: score >= 75,
        masteryGap: cleanStr(parsed.masteryGap || '请核对推导关键步与边界假设。'),
        strengths: Array.isArray(parsed.strengths) ? parsed.strengths.map((s) => cleanStr(s)) : [],
        weaknesses: Array.isArray(parsed.weaknesses) ? parsed.weaknesses.map((w) => cleanStr(w)) : [],
        idealAnswerSummary: cleanStr(parsed.idealAnswerSummary || ''),
        suggestedNextStep: cleanStr(parsed.suggestedNextStep || '结合参考答案重做一遍关键推导。'),
        thinking,
      };
    }
  }

  // Fallback extraction if model replied in prose instead of strict JSON
  const scoreMatch = rawContent.match(/(\d{1,3})\s*(?:分|\/\s*100)/);
  const score = scoreMatch ? Math.max(0, Math.min(100, Number(scoreMatch[1]))) : 68;
  return {
    score,
    passed: score >= 75,
    masteryGap: rawContent.slice(0, 260) || '模型未按 JSON 格式返回，已保留批改原文。',
    strengths: [],
    weaknesses: ['建议对照参考答案逐条核查评分要点。'],
    idealAnswerSummary: rawContent,
    suggestedNextStep: '可在右侧 AI 伴学侧栏继续追问具体推导步骤。',
    thinking,
  };
}

/**
 * Ask the user's configured browser-direct AI to grade a subjective/calculation/proof/Feynman answer.
 */
export async function gradeAnswerWithAI(
  config: AIConfig,
  params: {
    mode: 'exercise' | 'feynman';
    title: string;
    prompt: string;
    referenceAnswer: string;
    rubricPoints: string[];
    userAnswer: string;
    userImages?: ImageAttachment[];
  },
  onThinkingUpdate?: (thinking: string) => void,
): Promise<AIGradeResult> {
  const hasImages = Boolean(params.userImages && params.userImages.length > 0);
  const systemPrompt = `你是《信息科学经典理论》课程的严格阅卷与费曼诊断专家。
请根据题目、参考解答、评分要点，对学生的中文/Markdown/LaTeX作答${hasImages ? '以及附带的手写推导/公式图片' : ''}进行精准打分与认知漏洞诊断。
注意：所有数学符号与公式请使用合法 JSON 双反斜杠转义（例如 "$\\\\log_2 \\\\frac{1}{8}$"），便于页面 KaTeX 直接渲染。
只输出合法 JSON（可以包裹在 \`\`\`json ... \`\`\` 中），字段必须严格包含：
{
  "score": 0到100的整数（>=75视为过关，<75视为需收入错题本）,
  "masteryGap": "一句话精准指出核心认知漏洞或已掌握的亮点（支持 LaTeX）",
  "strengths": ["答对或直觉准确的点1（支持 LaTeX）", "..."],
  "weaknesses": ["遗漏的假设/公式错误/概念混淆1（支持 LaTeX）", "..."],
  "idealAnswerSummary": "简明扼要的满分核心思路（支持 LaTeX 如 $D(p\\\\|q)\\\\ge 0$）",
  "suggestedNextStep": "下一步最功利的巩固动作"
}`;

  const userPrompt = `【批改场景】：${params.mode === 'feynman' ? '费曼复述检验（重点看是否真懂直觉与关键边界，而非背诵字面）' : '主观推导/计算题批改'}
【题目】：${params.title}
${params.prompt}

【参考解答】：
${params.referenceAnswer}

【核心得分点】：
${params.rubricPoints.map((p, i) => `${i + 1}. ${p}`).join('\n')}

【学生文字作答】：
${params.userAnswer.trim() || (hasImages ? '（学生未输入文字，请直接识别并批改下方附带的手写推导图片）' : '')}${
    hasImages ? `\n\n【附带图片】：共 ${params.userImages!.length} 张手写/草稿图片，请逐行核对公式推导与边界条件。` : ''
  }`;

  const result = await streamAIChat(
    config,
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt, images: params.userImages },
    ],
    {
      onUpdate: (partial) => {
        if (onThinkingUpdate && partial.thinking) {
          onThinkingUpdate(partial.thinking);
        }
      },
    },
  );

  return parseAIGradeResponse(result.content, result.thinking);
}

/**
 * Helper to create a clean demo assistant message that illustrates expandable <think> UX
 * without pretending to have called a remote model.
 */
export function buildThinkingDemoMessage(contextTitle: string): AIMessage {
  return {
    id: `demo-${Date.now()}`,
    role: 'assistant',
    style: 'pragmatic',
    contextLabel: contextTitle,
    thinking: `【本地演示思考链 — 未发起外部网络请求】
1. 识别当前知识点：「${contextTitle}」
2. 按「功利速通」风格拆解：先给物理直觉，再给核心公式与边界反例。
3. 当你在右上角配置好本机 Ollama（如 deepseek-r1:8b）或 DeepSeek/Gemini API Key 后，这里会实时流式展示模型的真实 <think> 推理过程，全部请求直接从你的浏览器发出，不经过任何云端中转。`,
    content: `这是一条**思考过程折叠演示消息**（点击上方「思考过程」可展开/收起）。

对于 **${contextTitle}**，配置好本地直连模型后，你可以直接对我说：
- 「用一句话讲透这里的直觉，并举一个容易踩坑的反例」
- 「帮我一步步检查这道题的 LaTeX 推导：$$D(p\\|q) = \\sum_x p(x)\\log\\frac{p(x)}{q(x)} \\ge 0$$」
- 「按费曼学习法向我连环追问 3 个问题，测测我是不是假懂」`,
    timestamp: Date.now(),
    durationMs: 420,
  };
}
