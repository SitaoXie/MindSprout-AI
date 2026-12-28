import React, { useEffect, useId, useState } from 'react';
import { Check, Code2, Copy, GitBranch } from 'lucide-react';
import type { AgentDiagramPayload } from '../types/agent';
import { copyTextToClipboard } from '../utils/clipboard';

import {
  clampVisualScalePct,
  computeDiagramDimensions,
  DEFAULT_VISUAL_SCALE_PCT,
} from '../utils/blackboard';
import { VisualScaleControl } from './VisualScaleControl';

interface AgentDiagramCardProps {
  payload: AgentDiagramPayload;
  scalePct?: number;
  onScaleChange?: (nextScalePct: number) => void;
}

type MermaidModule = (typeof import('mermaid'))['default'];
let mermaidInstancePromise: Promise<MermaidModule> | null = null;

async function getInitializedMermaid(): Promise<MermaidModule> {
  if (!mermaidInstancePromise) {
    mermaidInstancePromise = import('mermaid').then((mod) => {
      const mermaid = mod.default;
      mermaid.initialize({
        startOnLoad: false,
        securityLevel: 'strict',
        theme: 'base',
        themeVariables: {
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          primaryColor: '#e0f2fe',
          primaryTextColor: '#0f172a',
          primaryBorderColor: '#0284c7',
          lineColor: '#475569',
          secondaryColor: '#f8fafc',
          tertiaryColor: '#fef3c7',
          edgeLabelBackground: '#ffffff',
        },
      });
      return mermaid;
    });
  }
  return mermaidInstancePromise;
}

export const AgentDiagramCard: React.FC<AgentDiagramCardProps> = ({
  payload,
  scalePct,
  onScaleChange,
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const [svgHtml, setSvgHtml] = useState<string | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [showSource, setShowSource] = useState(false);
  const [copied, setCopied] = useState(false);
  const [localScalePct, setLocalScalePct] = useState<number>(DEFAULT_VISUAL_SCALE_PCT);

  const effectiveScalePct = clampVisualScalePct(scalePct ?? localScalePct);
  const handleScaleChange = (next: number) => {
    const clamped = clampVisualScalePct(next);
    if (onScaleChange) {
      onScaleChange(clamped);
    } else {
      setLocalScalePct(clamped);
    }
  };
  const { cardMaxWidthPx, stageMaxWidthPx, maxHeightPx } =
    computeDiagramDimensions(effectiveScalePct);

  useEffect(() => {
    let cancelled = false;
    const render = async () => {
      try {
        const mermaid = await getInitializedMermaid();
        const renderId = `mmd-${uid}-${Date.now()}`;
        const { svg } = await mermaid.render(renderId, payload.code);
        if (!cancelled) {
          setSvgHtml(svg);
          setRenderError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setSvgHtml(null);
          setRenderError(err instanceof Error ? err.message : 'Mermaid 语法解析失败');
        }
      }
    };
    void render();
    return () => {
      cancelled = true;
    };
  }, [payload.code, uid]);

  const handleCopy = async () => {
    const ok = await copyTextToClipboard(payload.code);
    if (!ok) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <section
      data-testid="agent-diagram-card"
      data-visual-scale={effectiveScalePct}
      style={{ maxWidth: `${cardMaxWidthPx}px` }}
      className="mt-3 w-full rounded-lg border border-slate-200 bg-white overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-3.5 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <GitBranch className="h-3.5 w-3.5 text-sky-700 shrink-0" />
          <span className="text-xs font-bold text-slate-900 truncate">{payload.title}</span>
          {payload.diagramType && (
            <span className="font-mono text-[10px] text-slate-500 shrink-0">
              · {payload.diagramType}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <VisualScaleControl
            scalePct={effectiveScalePct}
            onChange={handleScaleChange}
            testIdPrefix="diagram-scale"
          />
          <button
            type="button"
            onClick={() => setShowSource((v) => !v)}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-sky-500 hover:text-sky-800 cursor-pointer"
          >
            <Code2 className="h-3 w-3" />
            <span>{showSource ? '隐藏源码' : 'Mermaid 源码'}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-sky-500 hover:text-sky-800 cursor-pointer"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-700" /> : <Copy className="h-3 w-3" />}
            <span>{copied ? '已复制' : '复制源码'}</span>
          </button>
        </div>
      </div>

      <div className="p-3 space-y-2.5">
        {svgHtml ? (
          <div
            data-testid="mermaid-svg-stage"
            style={{ maxWidth: `${stageMaxWidthPx}px` }}
            className="mx-auto overflow-auto rounded-md border border-slate-200 bg-slate-50/50 p-3 flex justify-center [&>svg]:max-w-full [&>svg]:h-auto"
          >
            <div
              className="w-full flex justify-center [&>svg]:max-w-full [&>svg]:max-h-full [&>svg]:w-auto [&>svg]:h-auto"
              style={{ maxHeight: `${maxHeightPx}px` }}
              dangerouslySetInnerHTML={{ __html: svgHtml }}
            />
          </div>
        ) : renderError ? (
          <div className="rounded-md border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 space-y-1.5">
            <div className="font-semibold">▲ 结构图渲染遇到语法问题，已展示 Mermaid 源码：</div>
            <div className="font-mono text-[11px] text-amber-800">{renderError}</div>
            <pre className="overflow-x-auto rounded border border-amber-200 bg-white p-2 font-mono text-[11px] text-slate-700">
              {payload.code}
            </pre>
          </div>
        ) : (
          <div className="rounded-md border border-slate-200 bg-slate-50/50 p-6 text-center text-xs text-slate-500">
            正在渲染 Mermaid 结构图...
          </div>
        )}

        {showSource && (
          <pre className="overflow-x-auto rounded-md border border-slate-200 bg-slate-950 px-3 py-2 font-mono text-[11px] text-slate-100 leading-relaxed">
            <code>{payload.code}</code>
          </pre>
        )}

        {payload.caption && (
          <p className="text-[11px] text-slate-600 leading-relaxed">{payload.caption}</p>
        )}
      </div>
    </section>
  );
};
