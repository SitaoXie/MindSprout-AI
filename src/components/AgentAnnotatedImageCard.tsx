import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  Maximize2,
  ScanSearch,
  X,
} from 'lucide-react';
import type {
  AgentAnnotatedImagePayload,
  AgentImageAnnotationSeverity,
} from '../types/agent';
import {
  clampVisualScalePct,
  computeAnnotatedImageMaxHeight,
  DEFAULT_VISUAL_SCALE_PCT,
} from '../utils/blackboard';
import { VisualScaleControl } from './VisualScaleControl';
import { MarkdownMath } from './MarkdownMath';

interface AgentAnnotatedImageCardProps {
  payload: AgentAnnotatedImagePayload;
  resolvedImageDataUrl?: string;
  scalePct?: number;
  onScaleChange?: (nextScalePct: number) => void;
}

const SEVERITY_STYLE: Record<
  AgentImageAnnotationSeverity,
  {
    border: string;
    bg: string;
    badge: string;
    cardActive: string;
    label: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  error: {
    border: 'border-rose-600',
    bg: 'bg-rose-500/12',
    badge: 'bg-rose-600 text-white',
    cardActive: 'border-rose-400 bg-rose-50/80',
    label: '待修正',
    Icon: AlertCircle,
  },
  warning: {
    border: 'border-amber-600',
    bg: 'bg-amber-500/12',
    badge: 'bg-amber-600 text-white',
    cardActive: 'border-amber-400 bg-amber-50/80',
    label: '注意边界',
    Icon: AlertTriangle,
  },
  correct: {
    border: 'border-emerald-600',
    bg: 'bg-emerald-500/12',
    badge: 'bg-emerald-600 text-white',
    cardActive: 'border-emerald-400 bg-emerald-50/80',
    label: '推导正确',
    Icon: CheckCircle2,
  },
  tip: {
    border: 'border-sky-600',
    bg: 'bg-sky-500/12',
    badge: 'bg-sky-600 text-white',
    cardActive: 'border-sky-400 bg-sky-50/80',
    label: '提示',
    Icon: Info,
  },
};

export const AgentAnnotatedImageCard: React.FC<AgentAnnotatedImageCardProps> = ({
  payload,
  resolvedImageDataUrl,
  scalePct,
  onScaleChange,
}) => {
  const [showOverlay, setShowOverlay] = useState(true);
  const [activeBoxId, setActiveBoxId] = useState<string | null>(
    payload.annotations[0]?.id ?? null,
  );
  const [lightboxOpen, setLightboxOpen] = useState(false);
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
  const inlineImageMaxHeightPx = computeAnnotatedImageMaxHeight(effectiveScalePct);

  const src = resolvedImageDataUrl || payload.imageDataUrl;

  const renderAnnotatedStage = (inLightbox: boolean) => (
    <div className="relative inline-block max-w-full overflow-hidden rounded-md border border-slate-200 bg-slate-100">
      {src ? (
        <img
          src={src}
          alt={payload.imageName}
          style={inLightbox ? undefined : { maxHeight: `${inlineImageMaxHeightPx}px` }}
          className={
            inLightbox
              ? 'max-h-[75vh] max-w-full w-auto h-auto block select-none'
              : 'max-w-full w-auto h-auto block select-none'
          }
        />
      ) : (
        <div className="p-8 text-xs text-slate-500">
          原图「{payload.imageName}」已从本地缓存清理，保留下方文字坐标批注。
        </div>
      )}

      {src && showOverlay && (
        <div className="absolute inset-0 pointer-events-none">
          {payload.annotations.map((box) => {
            const st = SEVERITY_STYLE[box.severity] ?? SEVERITY_STYLE.error;
            const isActive = activeBoxId === box.id;
            return (
              <button
                key={box.id}
                type="button"
                data-testid={`image-annotation-box-${box.index}`}
                aria-label={`批注 ${box.index}: ${box.label}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveBoxId(box.id);
                }}
                onMouseEnter={() => setActiveBoxId(box.id)}
                style={{
                  top: `${box.topPct}%`,
                  left: `${box.leftPct}%`,
                  width: `${box.widthPct}%`,
                  height: `${box.heightPct}%`,
                }}
                className={`pointer-events-auto absolute rounded border-2 transition-all cursor-pointer ${
                  st.border
                } ${st.bg} ${isActive ? 'ring-2 ring-slate-900/70 z-20' : 'z-10 opacity-90 hover:opacity-100'}`}
              >
                <span
                  className={`absolute ${
                    box.topPct < 15 ? 'top-0.5 left-0.5' : '-top-5 left-0'
                  } inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold whitespace-nowrap shadow-xs ${st.badge}`}
                >
                  <span>#{box.index}</span>
                  <span className="max-w-[140px] truncate">{box.label}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <section
      data-testid="agent-annotated-image-card"
      className="mt-3 rounded-lg border border-slate-200 bg-white overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-3.5 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <ScanSearch className="h-3.5 w-3.5 text-sky-700 shrink-0" />
          <span className="text-xs font-bold text-slate-900 truncate">{payload.title}</span>
          <span className="font-mono text-[10px] text-slate-500 shrink-0">
            · {payload.annotations.length} 处框选批注
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <VisualScaleControl
            scalePct={effectiveScalePct}
            onChange={handleScaleChange}
            showPresets={false}
            testIdPrefix="annotated-image-scale"
          />
          <button
            type="button"
            data-testid="toggle-image-annotations"
            onClick={() => setShowOverlay((v) => !v)}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-sky-500 hover:text-sky-800 cursor-pointer"
          >
            {showOverlay ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
            <span>{showOverlay ? '隐藏批注框' : '显示批注框'}</span>
          </button>
          {src && (
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-sky-500 hover:text-sky-800 cursor-pointer"
            >
              <Maximize2 className="h-3 w-3" />
              <span>放大查看</span>
            </button>
          )}
        </div>
      </div>

      <div className="p-3 space-y-3">
        {payload.summary && (
          <p className="text-xs text-slate-700 leading-relaxed">{payload.summary}</p>
        )}

        <div className="flex justify-center bg-slate-50/60 rounded-md p-2 border border-slate-100">
          {renderAnnotatedStage(false)}
        </div>

        {/* Numbered Callout Cards synchronized with bounding boxes */}
        <div className="space-y-1.5">
          {payload.annotations.map((box) => {
            const st = SEVERITY_STYLE[box.severity] ?? SEVERITY_STYLE.error;
            const Icon = st.Icon;
            const isActive = activeBoxId === box.id;
            return (
              <button
                key={box.id}
                type="button"
                data-testid={`image-annotation-item-${box.index}`}
                onClick={() => setActiveBoxId(box.id)}
                onMouseEnter={() => setActiveBoxId(box.id)}
                className={`w-full text-left rounded-md border px-3 py-2 text-xs transition-colors cursor-pointer ${
                  isActive ? st.cardActive : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex h-5 min-w-5 items-center justify-center rounded px-1 font-mono text-[11px] font-bold ${st.badge}`}
                  >
                    #{box.index}
                  </span>
                  <Icon className="h-3.5 w-3.5 shrink-0 text-slate-700" />
                  <span className="font-semibold text-slate-900">{box.label}</span>
                  <span className="text-[11px] text-slate-500">· {st.label}</span>
                  <span className="ml-auto font-mono text-[10px] text-slate-400 tabular-nums">
                    ({Math.round(box.leftPct)}%, {Math.round(box.topPct)}%)
                  </span>
                </div>
                <div className="mt-1 pl-7 text-slate-700 leading-relaxed">
                  <MarkdownMath content={box.comment} fontSizePx={13} />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {lightboxOpen && src && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4"
          onClick={() => setLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="放大查看手写批注图"
        >
          <div
            className="relative max-w-5xl w-full rounded-lg bg-white p-4 shadow-xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
              <div className="text-sm font-bold text-slate-900">{payload.title}</div>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label="关闭放大视图"
                className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex justify-center overflow-auto">{renderAnnotatedStage(true)}</div>
          </div>
        </div>
      )}
    </section>
  );
};
