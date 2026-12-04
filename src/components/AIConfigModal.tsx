import React, { useEffect, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  Lock,
  RefreshCw,
  Server,
  X,
  XCircle,
} from 'lucide-react';
import type {
  AIConfig,
  AIConnectionMode,
  AIModelOption,
  AIProviderPreset,
  ThinkingEffort,
} from '../types/learning';
import {
  AI_CONNECTION_MODES,
  AI_PROVIDER_PRESETS,
  buildGeminiStreamUrl,
  buildOpenAIChatUrl,
  fetchAvailableModels,
  getThinkingEffortMeta,
  isLocalOrPrivateUrl,
  normalizeBaseUrl,
  testAIConnection,
  THINKING_EFFORT_OPTIONS,
} from '../utils/aiClient';

interface AIConfigModalProps {
  open: boolean;
  config: AIConfig;
  onSave: (next: AIConfig) => void;
  onClose: () => void;
}

export const AIConfigModal: React.FC<AIConfigModalProps> = ({
  open,
  config,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<AIConfig>(config);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [fetchedModels, setFetchedModels] = useState<AIModelOption[]>([]);
  const [modelFetchStatus, setModelFetchStatus] = useState<{ ok: boolean; message: string } | null>(
    null,
  );
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    detail: string;
    latencyMs: number;
  } | null>(null);

  useEffect(() => {
    if (open) {
      setDraft(config);
      setTestResult(null);
      setModelFetchStatus(null);
    }
  }, [open, config]);

  if (!open) return null;

  const activePresetMeta =
    AI_PROVIDER_PRESETS.find((p) => p.id === draft.preset) ?? AI_PROVIDER_PRESETS[0];
  const activeEffortMeta = getThinkingEffortMeta(draft.thinkingEffort);
  const activeConnectionMode: AIConnectionMode = draft.connectionMode ?? 'direct-first';
  const activeConnectionMeta =
    AI_CONNECTION_MODES.find((m) => m.id === activeConnectionMode) ?? AI_CONNECTION_MODES[0];
  const isDraftLocal = isLocalOrPrivateUrl(draft.baseUrl);
  const resolvedChatPreview = draft.baseUrl.trim()
    ? draft.protocol === 'gemini'
      ? buildGeminiStreamUrl(draft.baseUrl, draft.model || 'gemini-2.5-flash', '')
      : buildOpenAIChatUrl(draft.baseUrl)
    : '';

  const handleSelectPreset = (presetId: AIProviderPreset) => {
    const meta = AI_PROVIDER_PRESETS.find((p) => p.id === presetId);
    if (!meta) return;
    setTestResult(null);
    setFetchedModels([]);
    setModelFetchStatus(null);
    setDraft((prev) => ({
      ...prev,
      preset: meta.id,
      protocol: meta.protocol,
      baseUrl: meta.defaultBaseUrl,
      model: meta.defaultModel,
    }));
  };

  const handleFetchModels = async () => {
    setFetchingModels(true);
    setModelFetchStatus(null);
    const res = await fetchAvailableModels({
      preset: draft.preset,
      protocol: draft.protocol,
      baseUrl: draft.baseUrl,
      apiKey: draft.apiKey,
      connectionMode: activeConnectionMode,
    });
    setFetchedModels(res.models);
    setModelFetchStatus({ ok: res.ok, message: res.message });
    if (res.ok && res.models.length > 0 && !res.models.some((m) => m.id === draft.model)) {
      setDraft((prev) => ({ ...prev, model: res.models[0].id }));
    }
    setFetchingModels(false);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const res = await testAIConnection({
      ...draft,
      baseUrl: normalizeBaseUrl(draft.baseUrl),
      connectionMode: activeConnectionMode,
    });
    setTestResult(res);
    setTesting(false);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...draft,
      baseUrl: normalizeBaseUrl(draft.baseUrl) || draft.baseUrl.trim(),
      connectionMode: activeConnectionMode,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-config-title"
    >
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 id="ai-config-title" className="text-base font-semibold text-slate-900">
              本地直连 AI 接口配置
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              所有对话、思考链与主观题批改均直接由你的浏览器发起，不经过任何云端代理服务器
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭配置窗口"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="overflow-y-auto p-5 space-y-5">
          {/* Local-first security guarantee */}
          <div className="flex items-start gap-2.5 rounded-md border border-emerald-200 bg-emerald-50/60 px-3.5 py-2.5 text-xs text-emerald-950">
            <Lock className="h-4 w-4 shrink-0 text-emerald-700 mt-0.5" />
            <div className="leading-relaxed">
              <strong>纯本地浏览器直连架构：</strong>
              API Key 仅保存在本机浏览器的 <code className="font-mono">localStorage</code> 中；支持直接连接你电脑上的{' '}
              <code className="font-mono">Ollama</code> / <code className="font-mono">LM Studio</code> 本地大模型，也支持直连 DeepSeek、OpenAI 兼容接口或 Gemini。
            </div>
          </div>

          {/* Provider Presets Grid */}
          <div>
            <div className="text-xs font-semibold text-slate-700 mb-2">选择接口预设</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {AI_PROVIDER_PRESETS.map((preset) => {
                const active = draft.preset === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset.id)}
                    className={`flex items-center justify-between rounded-md border px-3 py-2 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-sky-600 bg-sky-50/70 text-sky-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-xs font-semibold">{preset.label}</span>
                    <span className="font-mono text-[11px] text-slate-500">{preset.badge}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-slate-500">{activePresetMeta.hint}</p>
          </div>

          {/* Endpoint Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="cfg-baseurl" className="block text-xs font-semibold text-slate-700 mb-1">
                Base URL（接口地址，支持只填域名或完整 /chat/completions 路径）
              </label>
              <input
                id="cfg-baseurl"
                type="text"
                required
                value={draft.baseUrl}
                onChange={(e) => setDraft((prev) => ({ ...prev, baseUrl: e.target.value }))}
                placeholder="http://localhost:11434/v1 或 https://api.example.com/v1"
                className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
              />
              {resolvedChatPreview && (
                <div className="mt-1 text-[11px] text-slate-500 font-mono truncate" title={resolvedChatPreview}>
                  实际对话端点：POST {resolvedChatPreview}
                </div>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="cfg-key" className="block text-xs font-semibold text-slate-700 mb-1">
                API Key {activePresetMeta.requiresKey ? '（必填）' : '（本地模型可留空）'}
              </label>
              <div className="relative">
                <input
                  id="cfg-key"
                  type={showKey ? 'text' : 'password'}
                  value={draft.apiKey}
                  onChange={(e) => setDraft((prev) => ({ ...prev, apiKey: e.target.value }))}
                  placeholder={activePresetMeta.requiresKey ? 'sk-...' : '本地模型无需填写'}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 pr-9 font-mono text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((v) => !v)}
                  aria-label={showKey ? '隐藏密钥' : '显示密钥'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {/* Model ID + Auto-Discover Models */}
            <div className="sm:col-span-2 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="cfg-model" className="text-xs font-semibold text-slate-700">
                  模型名称（Model ID）
                </label>
                <button
                  type="button"
                  disabled={fetchingModels}
                  onClick={handleFetchModels}
                  className="inline-flex items-center gap-1.5 rounded border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-800 hover:bg-sky-100 disabled:opacity-50 cursor-pointer"
                >
                  {fetchingModels ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3 w-3" />
                  )}
                  尝试获取模型列表
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  id="cfg-model"
                  type="text"
                  required
                  value={draft.model}
                  onChange={(e) => setDraft((prev) => ({ ...prev, model: e.target.value }))}
                  placeholder="deepseek-r1:8b"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
                />

                <select
                  id="cfg-protocol"
                  aria-label="请求协议格式"
                  value={draft.protocol}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      protocol: e.target.value as 'openai' | 'gemini',
                    }))
                  }
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
                >
                  <option value="openai">OpenAI Chat Completions 兼容（含 Ollama / DeepSeek）</option>
                  <option value="gemini">Google Gemini REST 原生流式协议</option>
                </select>
              </div>

              {modelFetchStatus && (
                <div
                  className={`rounded-md border px-3 py-2 text-[11px] leading-relaxed ${
                    modelFetchStatus.ok
                      ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900'
                      : 'border-amber-200 bg-amber-50/70 text-amber-900'
                  }`}
                >
                  {modelFetchStatus.message}
                </div>
              )}

              {fetchedModels.length > 0 && (
                <div className="rounded-md border border-slate-200 bg-slate-50/80 p-2.5 space-y-1.5">
                  <label htmlFor="cfg-model-picker" className="block text-[11px] font-medium text-slate-600">
                    已发现 {fetchedModels.length} 个模型（选择后自动填入上方 Model ID）：
                  </label>
                  <select
                    id="cfg-model-picker"
                    value={fetchedModels.some((m) => m.id === draft.model) ? draft.model : ''}
                    onChange={(e) => {
                      if (e.target.value) {
                        setDraft((prev) => ({ ...prev, model: e.target.value }));
                      }
                    }}
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-sky-600 focus:outline-none"
                  >
                    <option value="">-- 从拉取结果中选择模型 --</option>
                    {fetchedModels.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label ? `${m.id} (${m.label})` : m.id}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Thinking Effort Selector */}
            <div className="sm:col-span-2 rounded-lg border border-slate-200 bg-slate-50/60 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <Brain className="h-3.5 w-3.5 text-sky-700" />
                  思考力度（Thinking Effort）
                </div>
                <span className="font-mono text-[11px] text-sky-700">{activeEffortMeta.label}</span>
              </div>

              <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="思考力度选择">
                {THINKING_EFFORT_OPTIONS.map((opt) => {
                  const active = draft.thinkingEffort === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, thinkingEffort: opt.id as ThinkingEffort }))
                      }
                      className={`rounded-md border px-2 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                {activeEffortMeta.desc}（OpenAI/Ollama 兼容接口发送 <code className="font-mono">reasoning_effort</code>，Gemini 映射为 <code className="font-mono">thinkingBudget</code>；不支持该参数的旧接口会自动降级重试）。
              </p>
            </div>

            {/* Request Transport / CORS Compatibility Mode */}
            <div className="sm:col-span-2 rounded-lg border border-slate-200 bg-slate-50/60 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                  <Globe className="h-3.5 w-3.5 text-sky-700" />
                  请求通道（解决 curl 可通但浏览器 CORS 拦截）
                </div>
                <span className="font-mono text-[11px] text-sky-700">{activeConnectionMeta.shortLabel}</span>
              </div>

              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="请求通道策略">
                {AI_CONNECTION_MODES.map((opt) => {
                  const active = activeConnectionMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, connectionMode: opt.id }))}
                      className={`rounded-md border px-2 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                      }`}
                    >
                      {opt.shortLabel}
                    </button>
                  );
                })}
              </div>

              <p className="text-[11px] text-slate-500 leading-relaxed">
                {activeConnectionMeta.desc}
                {isDraftLocal && (
                  <span className="block mt-1 text-amber-800">
                    当前为本机/内网地址，仅支持由你的浏览器直接访问（请确保本地模型服务端已允许 CORS，如 Ollama 设置 <code className="font-mono">OLLAMA_ORIGINS="*"</code>）。
                  </span>
                )}
              </p>
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                <label htmlFor="cfg-temp">采样温度 Temperature</label>
                <span className="font-mono tabular-nums text-sky-700">{draft.temperature.toFixed(1)}</span>
              </div>
              <input
                id="cfg-temp"
                type="range"
                min={0}
                max={1.2}
                step={0.1}
                value={draft.temperature}
                onChange={(e) => setDraft((prev) => ({ ...prev, temperature: Number(e.target.value) }))}
                className="w-full accent-sky-600 cursor-pointer"
              />
            </div>

            <div className="flex items-center">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={draft.showThinkingByDefault}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, showThinkingByDefault: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-slate-300 accent-sky-600"
                />
                默认自动展开模型的思考过程（Thinking）
              </label>
            </div>
          </div>

          {/* Connection test feedback */}
          {testResult && (
            <div
              className={`flex items-start gap-2 rounded-md border px-3.5 py-2.5 text-xs ${
                testResult.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-rose-200 bg-rose-50 text-rose-900'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
              ) : (
                <XCircle className="h-4 w-4 shrink-0 text-rose-600 mt-0.5" />
              )}
              <div>
                <div className="font-medium">{testResult.detail}</div>
                <div className="text-[11px] opacity-80 mt-0.5 font-mono tabular-nums">
                  往返耗时：{testResult.latencyMs} ms
                </div>
              </div>
            </div>
          )}

          {/* Footer actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              disabled={testing}
              onClick={handleTest}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Server className="h-3.5 w-3.5" />}
              测试浏览器直连
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-md px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-md bg-sky-700 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer"
              >
                保存本地配置
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
