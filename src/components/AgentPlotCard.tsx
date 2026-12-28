import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Activity, Pause, Play, RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { AgentPlotPanel, AgentPlotPayload } from '../types/agent';
import {
  evaluateMathCondition,
  evaluateMathScalar,
  evaluatePlotPanel,
  formatTickValue,
} from '../utils/plotEngine';

import {
  clampVisualScalePct,
  computePlotDimensions,
  DEFAULT_VISUAL_SCALE_PCT,
} from '../utils/blackboard';
import { VisualScaleControl } from './VisualScaleControl';

interface AgentPlotCardProps {
  payload: AgentPlotPayload;
  scalePct?: number;
  onScaleChange?: (nextScalePct: number) => void;
}

const SVG_W = 560;
const SVG_H = 264;
const PAD = { top: 24, right: 20, bottom: 38, left: 52 };
const PLOT_W = SVG_W - PAD.left - PAD.right;
const PLOT_H = SVG_H - PAD.top - PAD.bottom;

const SinglePlotSvg: React.FC<{
  panel: AgentPlotPanel;
  sliderValues: Record<string, number>;
  uid: string;
}> = ({ panel, sliderValues, uid }) => {
  const evaluated = useMemo(
    () => evaluatePlotPanel(panel, sliderValues),
    [panel, sliderValues],
  );
  const [hoverX, setHoverX] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const [xMin, xMax] = evaluated.xRange;
  const [yMin, yMax] = evaluated.yRange;

  const sx = (x: number) => PAD.left + ((x - xMin) / (xMax - xMin || 1)) * PLOT_W;
  const sy = (y: number) => PAD.top + ((yMax - y) / (yMax - yMin || 1)) * PLOT_H;

  const clampPlotY = (y: number) => Math.max(PAD.top, Math.min(PAD.top + PLOT_H, sy(y)));
  const zeroY = Math.max(PAD.top, Math.min(PAD.top + PLOT_H, sy(0)));
  const zeroXInRange = xMin <= 0 && xMax >= 0;
  const zeroYInRange = yMin <= 0 && yMax >= 0;

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0) return;
    const svgX = ((e.clientX - rect.left) / rect.width) * SVG_W;
    if (svgX < PAD.left || svgX > PAD.left + PLOT_W) {
      setHoverX(null);
      return;
    }
    const dataX = xMin + ((svgX - PAD.left) / PLOT_W) * (xMax - xMin);
    setHoverX(dataX);
  };

  // Find nearest value on primary trace for crosshair readout
  const hoverReadouts = useMemo(() => {
    if (hoverX === null) return [];
    const items: { label: string; color: string; y: number }[] = [];
    evaluated.traces.forEach((tr, idx) => {
      if (tr.type === 'line') {
        let bestDist = Infinity;
        let bestY: number | null = null;
        for (const seg of tr.segments) {
          for (const [px, py] of seg) {
            const d = Math.abs(px - hoverX);
            if (d < bestDist) {
              bestDist = d;
              bestY = py;
            }
          }
        }
        if (bestY !== null && bestDist <= (xMax - xMin) * 0.04) {
          items.push({ label: tr.label || `曲线 ${idx + 1}`, color: tr.color, y: bestY });
        }
      } else {
        let bestDist = Infinity;
        let bestY: number | null = null;
        for (const pt of tr.points) {
          const d = Math.abs(pt.x - hoverX);
          if (d < bestDist) {
            bestDist = d;
            bestY = pt.y;
          }
        }
        if (bestY !== null && bestDist <= (xMax - xMin) * 0.045) {
          items.push({ label: tr.label || `谱线 ${idx + 1}`, color: tr.color, y: bestY });
        }
      }
    });
    return items.slice(0, 3);
  }, [evaluated.traces, hoverX, xMax, xMin]);

  const clipId = `${uid}-clip`;

  return (
    <div className="rounded-md border border-slate-200 bg-slate-50/40 overflow-hidden">
      {(evaluated.title || hoverX !== null) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-white px-3 py-1.5 text-[11px]">
          <span className="font-semibold text-slate-800">{evaluated.title || ''}</span>
          {hoverX !== null ? (
            <span className="font-mono tabular-nums text-slate-600 flex flex-wrap items-center gap-2">
              <span>
                {evaluated.xVar}={formatTickValue(hoverX)}
              </span>
              {hoverReadouts.map((r, i) => (
                <span key={i} className="inline-flex items-center gap-1">
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: r.color }}
                  />
                  <span>{formatTickValue(r.y)}</span>
                </span>
              ))}
            </span>
          ) : (
            <span className="text-[10px] text-slate-400">移动鼠标查看精确坐标</span>
          )}
        </div>
      )}

      <div className="p-2 bg-white">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          className="w-full h-auto block select-none"
          role="img"
          aria-label={evaluated.title || `${evaluated.yLabel} vs ${evaluated.xLabel}`}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverX(null)}
        >
          <defs>
            <clipPath id={clipId}>
              <rect x={PAD.left} y={PAD.top} width={PLOT_W} height={PLOT_H} />
            </clipPath>
            {evaluated.traces.map((tr, i) => (
              <marker
                key={`imp-${i}`}
                id={`${uid}-imp-${i}`}
                viewBox="0 0 10 10"
                refX="7"
                refY="5"
                markerWidth="6.5"
                markerHeight="6.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill={tr.color} />
              </marker>
            ))}
            {evaluated.annotations.map((ann, i) =>
              ann.type === 'arrow' ? (
                <marker
                  key={`ann-arr-${i}`}
                  id={`${uid}-ann-arr-${i}`}
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6.5"
                  markerHeight="6.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.2 L 9 5 L 0 8.8 z" fill={ann.color} />
                </marker>
              ) : null,
            )}
          </defs>

          {/* Plot canvas background */}
          <rect
            x={PAD.left}
            y={PAD.top}
            width={PLOT_W}
            height={PLOT_H}
            fill="#f8fafc"
            stroke="#e2e8f0"
            strokeWidth="1"
          />

          {/* Gridlines */}
          {evaluated.xTicks.map((tick, i) => {
            const x = sx(tick);
            return (
              <g key={`xg-${i}`}>
                <line
                  x1={x}
                  y1={PAD.top}
                  x2={x}
                  y2={PAD.top + PLOT_H}
                  stroke="#e2e8f0"
                  strokeWidth="1"
                  strokeDasharray={tick === 0 ? undefined : '2 3'}
                />
                <text
                  x={x}
                  y={PAD.top + PLOT_H + 14}
                  textAnchor="middle"
                  fontSize="10"
                  fill="#64748b"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {formatTickValue(tick)}
                </text>
              </g>
            );
          })}

          {evaluated.yTicks.map((tick, i) => {
            const y = sy(tick);
            return (
              <g key={`yg-${i}`}>
                <line
                  x1={PAD.left}
                  y1={y}
                  x2={PAD.left + PLOT_W}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeWidth="1"
                  strokeDasharray={tick === 0 ? undefined : '2 3'}
                />
                <text
                  x={PAD.left - 7}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="10"
                  fill="#64748b"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                >
                  {formatTickValue(tick)}
                </text>
              </g>
            );
          })}

          {/* Primary zero axes */}
          {zeroYInRange && (
            <line
              x1={PAD.left}
              y1={zeroY}
              x2={PAD.left + PLOT_W}
              y2={zeroY}
              stroke="#94a3b8"
              strokeWidth="1.2"
            />
          )}
          {zeroXInRange && (
            <line
              x1={sx(0)}
              y1={PAD.top}
              x2={sx(0)}
              y2={PAD.top + PLOT_H}
              stroke="#94a3b8"
              strokeWidth="1.2"
            />
          )}

          {/* Clipped layer: shaded regions, reference lines, traces, arrows */}
          <g clipPath={`url(#${clipId})`}>
            {/* Shade annotations */}
            {evaluated.annotations.map((ann, i) => {
              if (ann.type !== 'shade' || ann.xFrom === undefined || ann.xTo === undefined) {
                return null;
              }
              const x1 = sx(ann.xFrom);
              const x2 = sx(ann.xTo);
              const w = Math.max(1, x2 - x1);
              return (
                <g key={`shade-${i}`}>
                  <rect
                    x={x1}
                    y={PAD.top}
                    width={w}
                    height={PLOT_H}
                    fill={ann.color}
                    fillOpacity="0.14"
                  />
                  {ann.label && w > 24 && (
                    <text
                      x={x1 + w / 2}
                      y={PAD.top + 14}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="600"
                      fill={ann.color}
                    >
                      {ann.label}
                    </text>
                  )}
                </g>
              );
            })}

            {/* vline / hline annotations */}
            {evaluated.annotations.map((ann, i) => {
              if (ann.type === 'vline' && ann.x !== undefined) {
                const vx = sx(ann.x);
                return (
                  <g key={`vl-${i}`}>
                    <line
                      x1={vx}
                      y1={PAD.top}
                      x2={vx}
                      y2={PAD.top + PLOT_H}
                      stroke={ann.color}
                      strokeWidth="1.2"
                      strokeDasharray={ann.dashed ? '4 3' : undefined}
                    />
                    {ann.label && (
                      <text
                        x={vx + 4}
                        y={PAD.top + 32}
                        fontSize="10"
                        fontWeight="600"
                        fill={ann.color}
                      >
                        {ann.label}
                      </text>
                    )}
                  </g>
                );
              }
              if (ann.type === 'hline' && ann.y !== undefined) {
                const hy = sy(ann.y);
                return (
                  <g key={`hl-${i}`}>
                    <line
                      x1={PAD.left}
                      y1={hy}
                      x2={PAD.left + PLOT_W}
                      y2={hy}
                      stroke={ann.color}
                      strokeWidth="1.2"
                      strokeDasharray={ann.dashed ? '4 3' : undefined}
                    />
                    {ann.label && (
                      <text
                        x={PAD.left + 6}
                        y={hy - 4}
                        fontSize="10"
                        fontWeight="600"
                        fill={ann.color}
                      >
                        {ann.label}
                      </text>
                    )}
                  </g>
                );
              }
              return null;
            })}

            {/* Traces: line, stem, impulse */}
            {evaluated.traces.map((tr, idx) => {
              if (tr.type === 'line') {
                return (
                  <g key={`tr-line-${idx}`}>
                    {tr.segments.map((seg, sIdx) => {
                      if (seg.length < 2) return null;
                      const d = seg
                        .map(([px, py], pIdx) => `${pIdx === 0 ? 'M' : 'L'}${sx(px).toFixed(2)},${sy(py).toFixed(2)}`)
                        .join(' ');
                      return (
                        <path
                          key={sIdx}
                          d={d}
                          fill="none"
                          stroke={tr.color}
                          strokeWidth="2.1"
                          strokeLinejoin="round"
                          strokeLinecap="round"
                          strokeDasharray={tr.dashed ? '6 4' : undefined}
                        />
                      );
                    })}
                  </g>
                );
              }

              if (tr.type === 'stem') {
                return (
                  <g key={`tr-stem-${idx}`}>
                    {tr.points.map((pt, pIdx) => {
                      const cx = sx(pt.x);
                      const cy = clampPlotY(pt.y);
                      return (
                        <g key={pIdx}>
                          <line
                            x1={cx}
                            y1={zeroY}
                            x2={cx}
                            y2={cy}
                            stroke={tr.color}
                            strokeWidth="2"
                          />
                          <circle
                            cx={cx}
                            cy={cy}
                            r="3.8"
                            fill="#ffffff"
                            stroke={tr.color}
                            strokeWidth="2"
                          />
                        </g>
                      );
                    })}
                  </g>
                );
              }

              // Impulse (Dirac delta arrow)
              return (
                <g key={`tr-imp-${idx}`}>
                  {tr.points.map((pt, pIdx) => {
                    const cx = sx(pt.x);
                    const cy = clampPlotY(pt.y);
                    const labelY = pt.y >= 0 ? Math.max(PAD.top + 12, cy - 8) : Math.min(PAD.top + PLOT_H - 6, cy + 14);
                    return (
                      <g key={pIdx}>
                        <line
                          x1={cx}
                          y1={zeroY}
                          x2={cx}
                          y2={cy}
                          stroke={tr.color}
                          strokeWidth="2.3"
                          markerEnd={`url(#${uid}-imp-${idx})`}
                        />
                        <text
                          x={cx}
                          y={labelY}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="600"
                          fill={tr.color}
                          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                        >
                          {pt.pointLabel || formatTickValue(pt.y)}
                        </text>
                      </g>
                    );
                  })}
                </g>
              );
            })}

            {/* Arrow, point, text annotations */}
            {evaluated.annotations.map((ann, i) => {
              if (ann.type === 'arrow' && ann.from && ann.to) {
                const x1 = sx(ann.from[0]);
                const y1 = sy(ann.from[1]);
                const x2 = sx(ann.to[0]);
                const y2 = sy(ann.to[1]);
                return (
                  <g key={`arr-${i}`}>
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={ann.color}
                      strokeWidth="1.8"
                      markerEnd={`url(#${uid}-ann-arr-${i})`}
                    />
                    {ann.text && (
                      <text
                        x={(x1 + x2) / 2}
                        y={Math.min(y1, y2) - 6}
                        textAnchor="middle"
                        fontSize="10.5"
                        fontWeight="600"
                        fill={ann.color}
                      >
                        {ann.text}
                      </text>
                    )}
                  </g>
                );
              }
              if (ann.type === 'point' && ann.x !== undefined && ann.y !== undefined) {
                const px = sx(ann.x);
                const py = sy(ann.y);
                return (
                  <g key={`pt-${i}`}>
                    <circle cx={px} cy={py} r="4" fill={ann.color} />
                    {ann.text && (
                      <text x={px + 6} y={py - 6} fontSize="10" fontWeight="600" fill={ann.color}>
                        {ann.text}
                      </text>
                    )}
                  </g>
                );
              }
              if (ann.type === 'text' && ann.x !== undefined && ann.y !== undefined && ann.text) {
                return (
                  <text
                    key={`txt-${i}`}
                    x={sx(ann.x)}
                    y={sy(ann.y)}
                    fontSize="10.5"
                    fontWeight="600"
                    fill={ann.color}
                  >
                    {ann.text}
                  </text>
                );
              }
              return null;
            })}

            {/* Hover crosshair */}
            {hoverX !== null && (
              <line
                x1={sx(hoverX)}
                y1={PAD.top}
                x2={sx(hoverX)}
                y2={PAD.top + PLOT_H}
                stroke="#475569"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
            )}
          </g>

          {/* Axis Labels */}
          <text
            x={PAD.left + PLOT_W / 2}
            y={SVG_H - 6}
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill="#334155"
          >
            {evaluated.xLabel}
          </text>
          <text
            x={14}
            y={PAD.top + PLOT_H / 2}
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill="#334155"
            transform={`rotate(-90 14 ${PAD.top + PLOT_H / 2})`}
          >
            {evaluated.yLabel}
          </text>
        </svg>
      </div>

      {/* Trace Legend */}
      {evaluated.traces.some((t) => Boolean(t.label)) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 bg-slate-50/70 px-3 py-1.5 text-[11px] text-slate-600">
          {evaluated.traces.map((tr, i) =>
            tr.label ? (
              <span key={i} className="inline-flex items-center gap-1.5">
                {tr.type === 'stem' ? (
                  <span className="inline-flex items-center">
                    <span className="w-3 h-0.5" style={{ backgroundColor: tr.color }} />
                    <span
                      className="h-2 w-2 rounded-full border-2 bg-white -ml-0.5"
                      style={{ borderColor: tr.color }}
                    />
                  </span>
                ) : tr.type === 'impulse' ? (
                  <span
                    className="font-mono text-xs font-bold leading-none"
                    style={{ color: tr.color }}
                  >
                    ↑δ
                  </span>
                ) : (
                  <span
                    className="inline-block w-4 h-0.5"
                    style={{
                      backgroundColor: tr.dashed ? 'transparent' : tr.color,
                      borderTop: tr.dashed ? `2px dashed ${tr.color}` : undefined,
                    }}
                  />
                )}
                <span>{tr.label}</span>
              </span>
            ) : null,
          )}
        </div>
      )}
    </div>
  );
};

const RotatingPhasorsStage: React.FC<{
  omega: number;
  amplitude: number;
  uid: string;
}> = ({ omega, amplitude, uid }) => {
  const [t, setT] = useState(0.7);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setT((prev) => (prev + dt) % (2 * Math.PI / Math.max(0.2, omega)));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, omega]);

  const period = (2 * Math.PI) / Math.max(0.2, omega);
  const theta = omega * t;
  const rHalf = amplitude / 2;

  // Complex plane coordinates
  const cx = 135;
  const cy = 128;
  const scale = 44; // 1 unit = 44px
  const posX = cx + rHalf * Math.cos(theta) * scale;
  const posY = cy - rHalf * Math.sin(theta) * scale;
  const negX = cx + rHalf * Math.cos(-theta) * scale;
  const negY = cy - rHalf * Math.sin(-theta) * scale;
  const sumVal = amplitude * Math.cos(theta);
  const sumX = cx + sumVal * scale;
  const sumY = cy;

  // Waveform on right
  const wfW = 300;
  const wfH = 256;
  const wfLeft = 36;
  const wfRight = 286;
  const wfTop = 28;
  const wfBottom = 224;
  const wfMidY = (wfTop + wfBottom) / 2;
  const tMax = Math.max(6.28, period * 1.5);
  const wx = (time: number) => wfLeft + (time / tMax) * (wfRight - wfLeft);
  const wy = (val: number) => wfMidY - (val / 2.2) * ((wfBottom - wfTop) / 2);

  const wavePath = useMemo(() => {
    const pts: string[] = [];
    for (let k = 0; k <= 140; k += 1) {
      const tk = (tMax * k) / 140;
      const yk = amplitude * Math.cos(omega * tk);
      pts.push(`${k === 0 ? 'M' : 'L'}${wx(tk).toFixed(1)},${wy(yk).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [amplitude, omega, tMax]);

  const curTMod = t % tMax;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs">
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="phasor-play-toggle"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-800 cursor-pointer"
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{playing ? '暂停旋转' : '播放旋转指针'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setT(0);
            }}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:border-sky-500 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            <span>归零</span>
          </button>
        </div>

        <div className="flex items-center gap-2 min-w-[200px] flex-1 max-w-xs">
          <span className="font-mono text-[11px] text-slate-600 shrink-0 tabular-nums">
            t = {t.toFixed(2)}s
          </span>
          <input
            type="range"
            aria-label="时间相位滑块"
            min={0}
            max={Number(period.toFixed(3))}
            step={0.02}
            value={Math.min(period, t)}
            onChange={(e) => {
              setPlaying(false);
              setT(Number(e.target.value));
            }}
            className="w-full accent-sky-600 cursor-pointer"
          />
          <span className="font-mono text-[11px] font-semibold text-emerald-700 shrink-0 tabular-nums">
            cos={sumVal.toFixed(2)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Left: Complex Plane */}
        <div className="rounded-md border border-slate-200 bg-white p-2">
          <div className="text-[11px] font-semibold text-slate-700 px-1 pb-1">
            复平面旋转指针合成（虚部抵消，实部相加）
          </div>
          <svg viewBox="0 0 270 256" className="w-full h-auto block" role="img" aria-label="复平面反向旋转指针">
            <defs>
              <marker id={`${uid}-p-pos`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 9 5 L 0 9 z" fill="#0284c7" />
              </marker>
              <marker id={`${uid}-p-neg`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 9 5 L 0 9 z" fill="#d97706" />
              </marker>
              <marker id={`${uid}-p-sum`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M 0 1 L 9 5 L 0 9 z" fill="#059669" />
              </marker>
            </defs>
            <rect x="8" y="8" width="254" height="240" fill="#f8fafc" stroke="#e2e8f0" rx="4" />
            {/* Axes */}
            <line x1="18" y1={cy} x2="252" y2={cy} stroke="#94a3b8" strokeWidth="1.2" />
            <line x1={cx} y1="18" x2={cx} y2="238" stroke="#94a3b8" strokeWidth="1.2" />
            <text x="242" y={cy - 6} fontSize="10" fill="#475569" textAnchor="end">Re</text>
            <text x={cx + 6} y="28" fontSize="10" fill="#475569">Im</text>
            {/* Reference circles */}
            <circle cx={cx} cy={cy} r={rHalf * scale} fill="none" stroke="#cbd5e1" strokeDasharray="3 3" />
            <circle cx={cx} cy={cy} r={amplitude * scale} fill="none" stroke="#e2e8f0" strokeDasharray="2 3" />
            {/* Parallelogram guide lines */}
            <line x1={posX} y1={posY} x2={sumX} y2={sumY} stroke="#d97706" strokeWidth="1.2" strokeDasharray="3 3" strokeOpacity="0.7" />
            <line x1={negX} y1={negY} x2={sumX} y2={sumY} stroke="#0284c7" strokeWidth="1.2" strokeDasharray="3 3" strokeOpacity="0.7" />
            {/* Positive frequency phasor */}
            <line x1={cx} y1={cy} x2={posX} y2={posY} stroke="#0284c7" strokeWidth="2.4" markerEnd={`url(#${uid}-p-pos)`} />
            {/* Negative frequency phasor */}
            <line x1={cx} y1={cy} x2={negX} y2={negY} stroke="#d97706" strokeWidth="2.4" markerEnd={`url(#${uid}-p-neg)`} />
            {/* Resultant real sum */}
            <line x1={cx} y1={cy} x2={sumX} y2={sumY} stroke="#059669" strokeWidth="3" markerEnd={`url(#${uid}-p-sum)`} />
            <circle cx={sumX} cy={sumY} r="4.2" fill="#059669" />
            {/* Legend labels */}
            <text x="16" y="236" fontSize="9.5" fill="#0284c7" fontWeight="600">+(A/2)e^(+jωt)</text>
            <text x="106" y="236" fontSize="9.5" fill="#d97706" fontWeight="600">+(A/2)e^(-jωt)</text>
            <text x="196" y="236" fontSize="9.5" fill="#059669" fontWeight="600">= A·cos(ωt)</text>
          </svg>
        </div>

        {/* Right: Synchronized Time-Domain Cosine Waveform */}
        <div className="rounded-md border border-slate-200 bg-white p-2">
          <div className="text-[11px] font-semibold text-slate-700 px-1 pb-1">
            同步时域投影 x(t) = A·cos(ωt)
          </div>
          <svg viewBox={`0 0 ${wfW} ${wfH}`} className="w-full h-auto block" role="img" aria-label="时域余弦投影波形">
            <rect x={wfLeft} y={wfTop} width={wfRight - wfLeft} height={wfBottom - wfTop} fill="#f8fafc" stroke="#e2e8f0" />
            <line x1={wfLeft} y1={wfMidY} x2={wfRight} y2={wfMidY} stroke="#94a3b8" strokeWidth="1.1" />
            <path d={wavePath} fill="none" stroke="#059669" strokeWidth="2.2" />
            <line x1={wx(curTMod)} y1={wfTop} x2={wx(curTMod)} y2={wfBottom} stroke="#059669" strokeWidth="1" strokeDasharray="3 3" />
            <circle cx={wx(curTMod)} cy={wy(sumVal)} r="4.5" fill="#059669" stroke="#ffffff" strokeWidth="1.5" />
            <text x={wfLeft - 6} y={wfMidY + 3} textAnchor="end" fontSize="9.5" fill="#64748b" fontFamily="monospace">0</text>
            <text x={wfLeft - 6} y={wy(amplitude) + 3} textAnchor="end" fontSize="9.5" fill="#64748b" fontFamily="monospace">+{amplitude.toFixed(1)}</text>
            <text x={wfLeft - 6} y={wy(-amplitude) + 3} textAnchor="end" fontSize="9.5" fill="#64748b" fontFamily="monospace">-{amplitude.toFixed(1)}</text>
            <text x={(wfLeft + wfRight) / 2} y={wfH - 6} textAnchor="middle" fontSize="10" fontWeight="600" fill="#334155">t (s)</text>
          </svg>
        </div>
      </div>
    </div>
  );
};

export const AgentPlotCard: React.FC<AgentPlotCardProps> = ({
  payload,
  scalePct,
  onScaleChange,
}) => {
  const uid = useId().replace(/:/g, '');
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

  const initialSliders = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of payload.sliders ?? []) {
      map[s.name] = s.default;
    }
    return map;
  }, [payload.sliders]);

  const [sliderValues, setSliderValues] = useState<Record<string, number>>(initialSliders);

  useEffect(() => {
    setSliderValues(initialSliders);
  }, [initialSliders]);

  const hasSliders = Boolean(payload.sliders && payload.sliders.length > 0);
  const isMultiColumn =
    payload.preset === 'rotating_phasors' ||
    (payload.layout === 'side_by_side' && payload.panels.length > 1);
  const { cardMaxWidthPx, stageMaxWidthPx } = computePlotDimensions(
    effectiveScalePct,
    isMultiColumn,
  );

  return (
    <section
      data-testid="agent-plot-card"
      data-plot-preset={payload.preset ?? 'custom'}
      data-visual-scale={effectiveScalePct}
      style={{ maxWidth: `${cardMaxWidthPx}px` }}
      className="mt-3 w-full rounded-lg border border-slate-200 bg-white overflow-hidden"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-3.5 py-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            {hasSliders ? (
              <SlidersHorizontal className="h-3.5 w-3.5 text-sky-700 shrink-0" />
            ) : (
              <Activity className="h-3.5 w-3.5 text-sky-700 shrink-0" />
            )}
            <span className="truncate">{payload.title}</span>
          </div>
          {payload.subtitle && (
            <p className="mt-0.5 text-[11px] text-slate-600 leading-snug">{payload.subtitle}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <VisualScaleControl
            scalePct={effectiveScalePct}
            onChange={handleScaleChange}
            testIdPrefix="plot-scale"
          />
          {hasSliders && (
            <button
              type="button"
              onClick={() => setSliderValues(initialSliders)}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:border-sky-500 hover:text-sky-800 cursor-pointer shrink-0"
            >
              <RotateCcw className="h-3 w-3" />
              <span>重置参数</span>
            </button>
          )}
        </div>
      </div>

      <div className="p-3 space-y-3">
        {/* Live Readouts Bar */}
        {payload.readouts && payload.readouts.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {payload.readouts.map((ro, i) => {
              const val = evaluateMathScalar(ro.expr, sliderValues);
              const isAlert = ro.alertWhenExpr
                ? evaluateMathCondition(ro.alertWhenExpr, sliderValues)
                : false;
              const valText = Number.isFinite(val)
                ? `${val.toFixed(ro.precision ?? 2)}${ro.unit ? ` ${ro.unit}` : ''}`
                : '—';
              return (
                <div
                  key={i}
                  data-testid={`plot-readout-${i}`}
                  className={`flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-[11px] ${
                    ro.alertWhenExpr
                      ? isAlert
                        ? 'border-rose-300 bg-rose-50/80 text-rose-900'
                        : 'border-emerald-300 bg-emerald-50/70 text-emerald-900'
                      : 'border-slate-200 bg-slate-50/70 text-slate-700'
                  }`}
                >
                  <span className="font-medium">{ro.label}:</span>
                  <span className="font-mono font-bold tabular-nums">{valText}</span>
                  {ro.alertWhenExpr && (
                    <span className="font-semibold">
                      {isAlert ? ro.alertText || '▲ 告警' : ro.nominalText || '● 正常'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Interactive Parameter Sliders */}
        {hasSliders && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-md border border-slate-200 bg-slate-50/60 p-2.5">
            {payload.sliders!.map((sl) => {
              const currentVal = sliderValues[sl.name] ?? sl.default;
              return (
                <div key={sl.name} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor={`${uid}-sl-${sl.name}`} className="font-semibold text-slate-700">
                      {sl.label}
                    </label>
                    <span className="font-mono font-bold text-sky-800 tabular-nums">
                      {Number(currentVal.toFixed(3))}
                      {sl.unit ? ` ${sl.unit}` : ''}
                    </span>
                  </div>
                  <input
                    id={`${uid}-sl-${sl.name}`}
                    data-testid={`plot-slider-${sl.name}`}
                    type="range"
                    min={sl.min}
                    max={sl.max}
                    step={sl.step}
                    value={currentVal}
                    onChange={(e) => {
                      const nextVal = Number(e.target.value);
                      setSliderValues((prev) => ({ ...prev, [sl.name]: nextVal }));
                    }}
                    className="w-full accent-sky-600 cursor-pointer"
                  />
                  <div className="flex justify-between font-mono text-[10px] text-slate-400 tabular-nums">
                    <span>
                      {sl.min}
                      {sl.unit ? ` ${sl.unit}` : ''}
                    </span>
                    <span>
                      {sl.max}
                      {sl.unit ? ` ${sl.unit}` : ''}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Plot Stage: Rotating Phasor Preset OR Multi-Panel Declarative SVG */}
        <div style={{ maxWidth: `${stageMaxWidthPx}px` }} className="w-full mx-auto">
          {payload.preset === 'rotating_phasors' ? (
            <RotatingPhasorsStage
              omega={sliderValues.omega ?? 1.5}
              amplitude={sliderValues.A ?? 1.0}
              uid={uid}
            />
          ) : (
            <div
              className={`grid gap-3 ${
                payload.layout === 'side_by_side' && payload.panels.length > 1
                  ? 'grid-cols-1 md:grid-cols-2'
                  : 'grid-cols-1'
              }`}
            >
              {payload.panels.map((panel, pIdx) => (
                <SinglePlotSvg
                  key={pIdx}
                  panel={panel}
                  sliderValues={sliderValues}
                  uid={`${uid}-p${pIdx}`}
                />
              ))}
            </div>
          )}
        </div>

        {payload.caption && (
          <p className="text-[11px] text-slate-600 leading-relaxed">{payload.caption}</p>
        )}
      </div>
    </section>
  );
};
