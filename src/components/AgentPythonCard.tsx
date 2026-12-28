import React, { useState } from 'react';
import { Check, Code2, Copy, Loader2, Play, Terminal } from 'lucide-react';
import type { AgentPythonResult } from '../types/agent';
import { runPythonInBrowser } from '../utils/pythonSandbox';
import { copyTextToClipboard } from '../utils/clipboard';

interface AgentPythonCardProps {
  initialRun: AgentPythonResult;
}

export const AgentPythonCard: React.FC<AgentPythonCardProps> = ({ initialRun }) => {
  const [code, setCode] = useState(initialRun.code);
  const [runResult, setRunResult] = useState<AgentPythonResult>(initialRun);
  const [isEditing, setIsEditing] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleRerun = async () => {
    if (isRunning) return;
    setIsRunning(true);
    try {
      const next = await runPythonInBrowser(code, {
        title: initialRun.title,
        purpose: initialRun.purpose,
      });
      setRunResult(next);
    } finally {
      setIsRunning(false);
    }
  };

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(code);
    if (!ok) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const displayOutput = runResult.stdout || runResult.resultText || '';

  return (
    <section
      data-testid="agent-python-card"
      className="mt-3 rounded-lg border border-slate-200 bg-white overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-3.5 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <Terminal className="h-3.5 w-3.5 text-sky-700 shrink-0" />
          <span className="text-xs font-bold text-slate-900 truncate">
            {runResult.title || 'Python 数值验算沙箱'}
          </span>
          <span className="font-mono text-[10px] text-slate-500 shrink-0">
            · {runResult.engine === 'pyodide' ? 'Pyodide 浏览器内核' : '本地数值引擎'} ·{' '}
            <span className="tabular-nums">{runResult.durationMs}ms</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsEditing((v) => !v)}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-sky-500 hover:text-sky-800 cursor-pointer"
          >
            <Code2 className="h-3 w-3" />
            <span>{isEditing ? '收起编辑' : '改参数重算'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-sky-500 hover:text-sky-800 cursor-pointer"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-700" /> : <Copy className="h-3 w-3" />}
            <span>{copied ? '已复制' : '复制代码'}</span>
          </button>
          <button
            type="button"
            data-testid="python-rerun-btn"
            disabled={isRunning}
            onClick={() => void handleRerun()}
            className="inline-flex items-center gap-1 rounded bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-sky-800 disabled:opacity-50 cursor-pointer"
          >
            {isRunning ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Play className="h-3 w-3" />
            )}
            <span>{isRunning ? '运行中...' : '运行验算'}</span>
          </button>
        </div>
      </div>

      <div className="p-3 space-y-2.5">
        {isEditing ? (
          <textarea
            value={code}
            onChange={(e) => setCode(e.target.value)}
            rows={Math.max(4, Math.min(12, code.split('\n').length + 1))}
            aria-label="编辑 Python 验算代码"
            className="w-full rounded-md border border-slate-300 bg-slate-950 p-2.5 font-mono text-xs text-slate-100 leading-relaxed focus:border-sky-500 focus:outline-none"
          />
        ) : (
          <pre className="overflow-x-auto rounded-md border border-slate-200 bg-slate-950 px-3 py-2.5 font-mono text-xs text-slate-100 leading-relaxed">
            <code>{code}</code>
          </pre>
        )}

        <div
          data-testid="python-output-box"
          className={`rounded-md border px-3 py-2 text-xs font-mono ${
            runResult.ok
              ? 'border-emerald-200 bg-emerald-50/60 text-emerald-950'
              : 'border-rose-200 bg-rose-50/70 text-rose-900'
          }`}
        >
          <div className="mb-1 flex items-center justify-between text-[10px] font-sans font-semibold">
            <span>{runResult.ok ? '● 验算输出' : '▲ 执行异常'}</span>
            {runResult.purpose && <span className="text-slate-500 font-normal">{runResult.purpose}</span>}
          </div>
          {displayOutput && (
            <pre className="whitespace-pre-wrap break-words leading-relaxed">{displayOutput}</pre>
          )}
          {runResult.stderr && (
            <pre className="whitespace-pre-wrap break-words text-rose-700 leading-relaxed mt-1">
              {runResult.stderr}
            </pre>
          )}
          {!displayOutput && !runResult.stderr && (
            <span className="text-slate-500">（执行完成，无标准输出）</span>
          )}
        </div>
      </div>
    </section>
  );
};
