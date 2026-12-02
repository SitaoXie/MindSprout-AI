import type {
  AIConfig,
  AIGradeResult,
  AIMessage,
  AIModelOption,
  AIProviderPreset,
  AIStyleId,
  ThinkingEffort,
} from '../types/learning';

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
};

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

/**
 * Check whether user has configured a usable client-side endpoint.
 */
export function isAIConfigReady(config: AIConfig): boolean {
  if (!config.baseUrl.trim() || !config.model.trim()) return false;
  const presetMeta = AI_PROVIDER_PRESETS.find((p) => p.id === config.preset);
  if (presetMeta && presetMeta.requiresKey && !config.apiKey.trim()) {
    return false;
  }
  return true;
}

/**
 * Build OpenAI-compatible chat/completions URL cleanly without duplicate slashes.
 */
export function buildOpenAIChatUrl(baseUrl: string): string {
  const cleaned = baseUrl.trim().replace(/\/+$/, '');
  if (cleaned.endsWith('/chat/completions')) return cleaned;
  return `${cleaned}/chat/completions`;
}

/**
 * Build OpenAI-compatible /models URL from a Base URL (or full chat/completions URL).
 */
export function buildOpenAIModelsUrl(baseUrl: string): string {
  const cleaned = baseUrl.trim().replace(/\/+$/, '').replace(/\/chat\/completions$/, '');
  if (cleaned.endsWith('/models')) return cleaned;
  return `${cleaned}/models`;
}

/**
 * Build Ollama native /api/tags URL as fallback when /v1/models is unavailable.
 */
export function buildOllamaTagsUrl(baseUrl: string): string {
  const cleaned = baseUrl
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/chat\/completions$/, '')
    .replace(/\/v1$/, '');
  return `${cleaned}/api/tags`;
}

/**
 * Build Gemini native REST SSE streaming URL.
 */
export function buildGeminiStreamUrl(baseUrl: string, model: string, apiKey: string): string {
  const cleaned = baseUrl.trim().replace(/\/+$/, '');
  const safeModel = encodeURIComponent(model.trim());
  const safeKey = encodeURIComponent(apiKey.trim());
  return `${cleaned}/models/${safeModel}:streamGenerateContent?alt=sse&key=${safeKey}`;
}

/**
 * Build Gemini native REST models list URL.
 */
export function buildGeminiModelsUrl(baseUrl: string, apiKey: string): string {
  const cleaned = baseUrl.trim().replace(/\/+$/, '');
  const safeKey = encodeURIComponent(apiKey.trim());
  return `${cleaned}/models?key=${safeKey}`;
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
 * Browser-direct model discovery for OpenAI-compatible, Ollama, LM Studio, DeepSeek, and Gemini endpoints.
 */
export async function fetchAvailableModels(
  config: Pick<AIConfig, 'preset' | 'protocol' | 'baseUrl' | 'apiKey'>,
): Promise<{ ok: boolean; models: AIModelOption[]; sourceUrl: string; message: string }> {
  const baseUrl = config.baseUrl.trim();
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
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    if (config.protocol === 'gemini') {
      const url = buildGeminiModelsUrl(baseUrl, config.apiKey);
      const res = await fetch(url, { method: 'GET', signal: controller.signal });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        return {
          ok: false,
          models: [],
          sourceUrl: url,
          message: `Gemini 模型接口返回 ${res.status}：${text.slice(0, 160) || res.statusText}`,
        };
      }
      const json = await res.json();
      const models = parseModelsResponse('gemini', json);
      return {
        ok: models.length > 0,
        models,
        sourceUrl: url,
        message:
          models.length > 0
            ? `已获取 ${models.length} 个可用 Gemini 模型，可直接下拉选择。`
            : '接口连通，但未返回支持文本生成的模型，可手动输入模型 ID。',
      };
    }

    const headers: Record<string, string> = {};
    if (config.apiKey.trim()) {
      headers.Authorization = `Bearer ${config.apiKey.trim()}`;
    }

    const primaryUrl = buildOpenAIModelsUrl(baseUrl);
    try {
      const res = await fetch(primaryUrl, { method: 'GET', headers, signal: controller.signal });
      if (res.ok) {
        const json = await res.json();
        const models = parseModelsResponse('openai', json);
        if (models.length > 0) {
          return {
            ok: true,
            models,
            sourceUrl: primaryUrl,
            message: `已获取 ${models.length} 个可用模型，可直接选择或搜索。`,
          };
        }
      } else if (res.status === 401 || res.status === 403) {
        return {
          ok: false,
          models: [],
          sourceUrl: primaryUrl,
          message: `鉴权失败（HTTP ${res.status}），请检查 API Key 是否正确填写。`,
        };
      }
    } catch {
      // If Ollama endpoint, try native /api/tags fallback below
      if (config.preset !== 'ollama' && !baseUrl.includes('11434')) {
        throw new Error('无法连接到 /models 接口（可能是服务未启动、地址错误或跨域 CORS 受限）。');
      }
    }

    if (config.preset === 'ollama' || baseUrl.includes('11434')) {
      const ollamaUrl = buildOllamaTagsUrl(baseUrl);
      const res = await fetch(ollamaUrl, { method: 'GET', signal: controller.signal });
      if (res.ok) {
        const json = await res.json();
        const models = parseModelsResponse('openai', json);
        return {
          ok: models.length > 0,
          models,
          sourceUrl: ollamaUrl,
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
      message: '未能从该接口读取到模型列表（部分中转站会关闭 /models 端点），你仍可直接手动填写模型名称。',
    };
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    const baseMsg = isAbort
      ? '获取模型超时（10 秒无响应），请检查本地服务或网络连通性。'
      : err instanceof Error
        ? err.message
        : String(err);
    const corsTip =
      config.preset === 'ollama' || config.preset === 'lmstudio'
        ? ' 若为本机模型，请确认已开启 CORS（如 OLLAMA_ORIGINS="*"）。'
        : '';
    return {
      ok: false,
      models: [],
      sourceUrl: baseUrl,
      message: `${baseMsg}${corsTip}`,
    };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Pure OpenAI-compatible payload builder wiring thinkingEffort cleanly.
 */
export function buildOpenAIRequestBody(
  config: AIConfig,
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
  includeReasoningEffort: boolean = true,
): Record<string, unknown> {
  const body: Record<string, unknown> = {
    model: config.model.trim(),
    messages,
    temperature: config.temperature,
    stream: true,
  };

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
 * Pure Gemini REST payload builder wiring thinkingEffort into generationConfig.thinkingConfig.
 */
export function buildGeminiRequestBody(
  config: AIConfig,
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
): Record<string, unknown> {
  const systemMsg = messages.find((m) => m.role === 'system')?.content;
  const contents = messages
    .filter((m) => m.role !== 'system')
    .map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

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

export interface StreamCallbacks {
  onUpdate: (partial: { content: string; thinking: string; isInsideThink: boolean }) => void;
  signal?: AbortSignal;
}

/**
 * Direct browser-to-endpoint streaming AI call.
 * NEVER sends traffic to any cloud proxy — requests originate strictly from the user's browser.
 */
export async function streamAIChat(
  config: AIConfig,
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
  callbacks: StreamCallbacks,
): Promise<{ content: string; thinking: string }> {
  if (!isAIConfigReady(config)) {
    throw new Error('请先在右上角「AI 接口配置」中填写模型地址或 API Key。');
  }

  if (config.protocol === 'gemini') {
    return streamGeminiDirect(config, messages, callbacks);
  }
  return streamOpenAIDirect(config, messages, callbacks);
}

async function streamOpenAIDirect(
  config: AIConfig,
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
  callbacks: StreamCallbacks,
): Promise<{ content: string; thinking: string }> {
  const url = buildOpenAIChatUrl(config.baseUrl);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (config.apiKey.trim()) {
    headers.Authorization = `Bearer ${config.apiKey.trim()}`;
  }

  let response = await fetch(url, {
    method: 'POST',
    headers,
    signal: callbacks.signal,
    body: JSON.stringify(buildOpenAIRequestBody(config, messages, true)),
  });

  // Resilient fallback: if a strict OpenAI-compatible relay rejects `reasoning_effort` with HTTP 400, retry cleanly without it
  if (
    !response.ok &&
    response.status === 400 &&
    config.thinkingEffort &&
    config.thinkingEffort !== 'default'
  ) {
    const firstErr = await response.text().catch(() => '');
    if (/reasoning_effort|unknown|unrecognized|unsupported/i.test(firstErr)) {
      response = await fetch(url, {
        method: 'POST',
        headers,
        signal: callbacks.signal,
        body: JSON.stringify(buildOpenAIRequestBody(config, messages, false)),
      });
    } else {
      throw new Error(`接口返回 ${response.status}：${firstErr.slice(0, 220) || response.statusText}`);
    }
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`接口返回 ${response.status}：${errText.slice(0, 220) || response.statusText}`);
  }

  // Fallback if endpoint returned non-streaming JSON
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/event-stream') && !response.body) {
    const json = await response.json();
    const msg = json?.choices?.[0]?.message;
    const parsed = parseThinkingContent(
      msg?.content ?? '',
      msg?.reasoning_content ?? msg?.reasoning ?? '',
    );
    callbacks.onUpdate(parsed);
    return { content: parsed.content, thinking: parsed.thinking };
  }

  if (contentType.includes('application/json')) {
    const json = await response.json();
    const msg = json?.choices?.[0]?.message;
    const parsed = parseThinkingContent(
      msg?.content ?? '',
      msg?.reasoning_content ?? msg?.reasoning ?? '',
    );
    callbacks.onUpdate(parsed);
    return { content: parsed.content, thinking: parsed.thinking };
  }

  const reader = response.body!.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let rawContent = '';
  let externalReasoning = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || !trimmed.startsWith('data:')) continue;
      const dataStr = trimmed.slice(5).trim();
      if (dataStr === '[DONE]') continue;

      try {
        const parsedChunk = JSON.parse(dataStr);
        const delta = parsedChunk?.choices?.[0]?.delta;
        if (!delta) continue;
        if (typeof delta.reasoning_content === 'string') {
          externalReasoning += delta.reasoning_content;
        } else if (typeof delta.reasoning === 'string') {
          externalReasoning += delta.reasoning;
        }
        if (typeof delta.content === 'string') {
          rawContent += delta.content;
        }
        callbacks.onUpdate(parseThinkingContent(rawContent, externalReasoning));
      } catch {
        // Ignore incomplete SSE lines
      }
    }
  }

  const finalParsed = parseThinkingContent(rawContent, externalReasoning);
  callbacks.onUpdate({ ...finalParsed, isInsideThink: false });
  return { content: finalParsed.content, thinking: finalParsed.thinking };
}

async function streamGeminiDirect(
  config: AIConfig,
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[],
  callbacks: StreamCallbacks,
): Promise<{ content: string; thinking: string }> {
  const url = buildGeminiStreamUrl(config.baseUrl, config.model, config.apiKey);
  const body = buildGeminiRequestBody(config, messages);

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: callbacks.signal,
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Gemini 接口返回 ${response.status}：${errText.slice(0, 220) || response.statusText}`);
  }

  const reader = response.body!.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let rawContent = '';
  let externalReasoning = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const dataStr = trimmed.slice(5).trim();
      if (!dataStr || dataStr === '[DONE]') continue;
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
    }
  }

  const finalParsed = parseThinkingContent(rawContent, externalReasoning);
  callbacks.onUpdate({ ...finalParsed, isInsideThink: false });
  return { content: finalParsed.content, thinking: finalParsed.thinking };
}

/**
 * Test connectivity directly from user's browser.
 */
export async function testAIConnection(config: AIConfig): Promise<{ ok: boolean; detail: string; latencyMs: number }> {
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
    return {
      ok: true,
      detail: `本地直连成功（模型响应：“${res.content.slice(0, 24) || 'OK'}”）`,
      latencyMs,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const corsTip =
      config.preset === 'ollama' || config.preset === 'lmstudio'
        ? '（若为本地模型，请确认服务已启动并开启 CORS 跨域允许）'
        : '';
    return {
      ok: false,
      detail: `${msg}${corsTip}`,
      latencyMs: Date.now() - start,
    };
  }
}

/**
 * Parse structured JSON grading result returned by an LLM (resilient to code fences & extra text).
 */
export function parseAIGradeResponse(rawContent: string, thinking?: string): AIGradeResult {
  const jsonFenceMatch = rawContent.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = jsonFenceMatch ? jsonFenceMatch[1] : rawContent;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');

  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try {
      const parsed = JSON.parse(candidate.slice(firstBrace, lastBrace + 1));
      const score = Math.max(0, Math.min(100, Number(parsed.score ?? 60)));
      return {
        score,
        passed: score >= 75,
        masteryGap: String(parsed.masteryGap || '请核对推导关键步与边界假设。'),
        strengths: Array.isArray(parsed.strengths) ? parsed.strengths.map(String) : [],
        weaknesses: Array.isArray(parsed.weaknesses) ? parsed.weaknesses.map(String) : [],
        idealAnswerSummary: String(parsed.idealAnswerSummary || ''),
        suggestedNextStep: String(parsed.suggestedNextStep || '结合参考答案重做一遍关键推导。'),
        thinking,
      };
    } catch {
      // Fallback below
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
  },
  onThinkingUpdate?: (thinking: string) => void,
): Promise<AIGradeResult> {
  const systemPrompt = `你是《信息科学经典理论》课程的严格阅卷与费曼诊断专家。
请根据题目、参考解答、评分要点，对学生的中文/Markdown/LaTeX作答进行精准打分与认知漏洞诊断。
只输出合法 JSON（可以包裹在 \`\`\`json ... \`\`\` 中），字段必须严格包含：
{
  "score": 0到100的整数（>=75视为过关，<75视为需收入错题本）,
  "masteryGap": "一句话精准指出核心认知漏洞或已掌握的亮点",
  "strengths": ["答对或直觉准确的点1", "..."],
  "weaknesses": ["遗漏的假设/公式错误/概念混淆1", "..."],
  "idealAnswerSummary": "简明扼要的满分核心思路（支持 LaTeX 如 $D(p\\|q)\\ge 0$）",
  "suggestedNextStep": "下一步最功利的巩固动作"
}`;

  const userPrompt = `【批改场景】：${params.mode === 'feynman' ? '费曼复述检验（重点看是否真懂直觉与关键边界，而非背诵字面）' : '主观推导/计算题批改'}
【题目】：${params.title}
${params.prompt}

【参考解答】：
${params.referenceAnswer}

【核心得分点】：
${params.rubricPoints.map((p, i) => `${i + 1}. ${p}`).join('\n')}

【学生作答】：
${params.userAnswer}`;

  const result = await streamAIChat(
    config,
    [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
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
