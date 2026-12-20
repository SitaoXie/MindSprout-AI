import React, { useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { WidgetId } from '../types/learning';
import { computeSineAliasing, simulateKalman1D } from '../utils/signalLab';
import { computeQubitObservables } from '../utils/visualMath';
import {
  FourierSynthWidget,
  HuffmanTreeWidget,
  IDiagramWidget,
  KalmanLoopWidget,
} from './VisualDiagrams';

function hb(p: number): number {
  if (p <= 1e-6 || p >= 1 - 1e-6) return 0;
  return -(p * Math.log2(p) + (1 - p) * Math.log2(1 - p));
}

/**
 * 1. Binary Entropy h_b(p) + BSC vs BEC Channel Capacity Explorer
 */
const EntropyBscWidget: React.FC = () => {
  const [eps, setEps] = useState(0.15);

  const hVal = hb(eps);
  const cBsc = 1 - hVal;
  const cBec = 1 - eps;

  const width = 420;
  const height = 210;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const toX = (p: number) => padL + p * plotW;
  const toY = (v: number) => padT + (1 - v) * plotH;

  const { entropyPath, bscPath, becPath } = useMemo(() => {
    const ptsE: string[] = [];
    const ptsBsc: string[] = [];
    const ptsBec: string[] = [];
    for (let i = 0; i <= 100; i++) {
      const p = i / 100;
      const x = toX(p).toFixed(1);
      ptsE.push(`${i === 0 ? 'M' : 'L'}${x},${toY(hb(p)).toFixed(1)}`);
      ptsBsc.push(`${i === 0 ? 'M' : 'L'}${x},${toY(1 - hb(p)).toFixed(1)}`);
      ptsBec.push(`${i === 0 ? 'M' : 'L'}${x},${toY(1 - p).toFixed(1)}`);
    }
    return {
      entropyPath: ptsE.join(' '),
      bscPath: ptsBsc.join(' '),
      becPath: ptsBec.join(' '),
    };
  }, []);

  const insight =
    eps > 0.45 && eps < 0.55
      ? '临界盲区：ε ≈ 0.5 时 BSC 输出与输入完全独立，容量归零；但 BEC 仍能可靠传输 0.5 bit/use！'
      : eps > 0.75
        ? '对称性奇观：BSC 翻转率极高时只需接收端逐位取反，容量反而回升至 ' + cBsc.toFixed(3) + ' bit/use！'
        : '同等受损比例下，BEC 因告知了擦除位置，容量始终严格高于 BSC（差值 ' + (cBec - cBsc).toFixed(3) + ' bit）。';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
      <div className="lg:col-span-7">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto bg-white rounded border border-slate-200">
          {[0, 0.25, 0.5, 0.75, 1].map((v) => (
            <g key={v}>
              <line x1={padL} y1={toY(v)} x2={width - padR} y2={toY(v)} stroke="#E2E8F0" strokeDasharray="3 3" />
              <text x={padL - 8} y={toY(v) + 3.5} textAnchor="end" fontSize="10" fill="#64748B" className="font-mono">
                {v.toFixed(2)}
              </text>
            </g>
          ))}
          {[0, 0.25, 0.5, 0.75, 1].map((p) => (
            <text key={p} x={toX(p)} y={height - 10} textAnchor="middle" fontSize="10" fill="#64748B" className="font-mono">
              {p.toFixed(2)}
            </text>
          ))}
          <text x={padL + plotW / 2} y={height - 1} textAnchor="middle" fontSize="9.5" fill="#475569">
            翻转/删除概率 p (ε 或 γ)
          </text>

          <path d={entropyPath} fill="none" stroke="#94A3B8" strokeWidth="1.75" strokeDasharray="4 3" />
          <path d={becPath} fill="none" stroke="#059669" strokeWidth="2.2" />
          <path d={bscPath} fill="none" stroke="#0284C7" strokeWidth="2.4" />

          <line x1={toX(eps)} y1={padT} x2={toX(eps)} y2={padT + plotH} stroke="#CBD5E1" strokeWidth="1.2" />
          <circle cx={toX(eps)} cy={toY(hVal)} r="4" fill="#64748B" />
          <circle cx={toX(eps)} cy={toY(cBec)} r="4.5" fill="#059669" />
          <circle cx={toX(eps)} cy={toY(cBsc)} r="4.5" fill="#0284C7" />
        </svg>
        <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-sky-600 inline-block" /> BSC 容量 1 − h_b(ε)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-emerald-600 inline-block" /> BEC 容量 1 − γ
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-slate-400 inline-block" /> 二元熵 h_b(p)
          </span>
        </div>
      </div>

      <div className="lg:col-span-5 space-y-3">
        <div>
          <div className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1">
            <label htmlFor="slider-eps">噪声/擦除概率 ε = γ</label>
            <span className="font-mono tabular-nums text-sky-700 font-semibold">{eps.toFixed(2)}</span>
          </div>
          <input
            id="slider-eps"
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={eps}
            onChange={(e) => setEps(Number(e.target.value))}
            className="w-full accent-sky-600 cursor-pointer"
          />
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded border border-slate-200 bg-white p-2">
            <div className="text-[11px] text-slate-500">二元熵 h_b</div>
            <div className="font-mono text-sm font-semibold tabular-nums text-slate-800">{hVal.toFixed(3)} bit</div>
          </div>
          <div className="rounded border border-sky-200 bg-sky-50/50 p-2">
            <div className="text-[11px] text-sky-700">BSC 容量</div>
            <div className="font-mono text-sm font-semibold tabular-nums text-sky-900">{cBsc.toFixed(3)} bit</div>
          </div>
          <div className="rounded border border-emerald-200 bg-emerald-50/50 p-2">
            <div className="text-[11px] text-emerald-700">BEC 容量</div>
            <div className="font-mono text-sm font-semibold tabular-nums text-emerald-900">{cBec.toFixed(3)} bit</div>
          </div>
        </div>

        <p className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-700">
          {insight}
        </p>
      </div>
    </div>
  );
};

/**
 * 2. Kraft Inequality Budget & KL Penalty Sandbox
 */
const KraftHuffmanWidget: React.FC = () => {
  const [p1, setP1] = useState(0.5);
  const [p2, setP2] = useState(0.3);
  const p3 = Math.max(0.02, Number((1 - p1 - p2).toFixed(2)));
  const normSum = p1 + p2 + p3;
  const probs = [p1 / normSum, p2 / normSum, p3 / normSum];

  const [lengths, setLengths] = useState<[number, number, number]>([1, 2, 2]);

  const kraftSum = lengths.reduce((acc, l) => acc + Math.pow(2, -l), 0);
  const isValidKraft = kraftSum <= 1.0001;
  const entropy = probs.reduce((acc, p) => acc - p * Math.log2(p), 0);
  const avgLen = probs.reduce((acc, p, i) => acc + p * lengths[i], 0);
  const impliedQ = lengths.map((l) => Math.pow(2, -l) / kraftSum);
  const klPenalty = probs.reduce((acc, p, i) => acc + p * Math.log2(p / impliedQ[i]), 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-6 space-y-3">
        <div className="text-xs font-semibold text-slate-700">调节 3 符号信源概率分布与分配码长（二元码 D=2）</div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex justify-between text-xs text-slate-600 mb-1">
              <label htmlFor="kraft-p1">符号 A 概率 p₁</label>
              <span className="font-mono tabular-nums">{probs[0].toFixed(2)}</span>
            </div>
            <input
              id="kraft-p1"
              type="range"
              min={0.1}
              max={0.8}
              step={0.05}
              value={p1}
              onChange={(e) => {
                const next1 = Number(e.target.value);
                setP1(next1);
                if (next1 + p2 > 0.95) setP2(Number((0.95 - next1).toFixed(2)));
              }}
              className="w-full accent-sky-600 cursor-pointer"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs text-slate-600 mb-1">
              <label htmlFor="kraft-p2">符号 B 概率 p₂</label>
              <span className="font-mono tabular-nums">{probs[1].toFixed(2)}</span>
            </div>
            <input
              id="kraft-p2"
              type="range"
              min={0.05}
              max={Math.max(0.1, Number((0.95 - p1).toFixed(2)))}
              step={0.05}
              value={p2}
              onChange={(e) => setP2(Number(e.target.value))}
              className="w-full accent-sky-600 cursor-pointer"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1">
          {(['A', 'B', 'C'] as const).map((sym, idx) => (
            <div key={sym} className="rounded border border-slate-200 bg-white p-2.5">
              <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5">
                <span>符号 {sym}</span>
                <span className="font-mono tabular-nums">p={probs[idx].toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() =>
                    setLengths((prev) => {
                      const next = [...prev] as [number, number, number];
                      next[idx] = Math.max(1, next[idx] - 1);
                      return next;
                    })
                  }
                  className="h-6 w-6 rounded border border-slate-200 text-xs font-mono hover:bg-slate-100 cursor-pointer"
                >
                  -
                </button>
                <span className="font-mono text-sm font-semibold tabular-nums">l={lengths[idx]}</span>
                <button
                  type="button"
                  onClick={() =>
                    setLengths((prev) => {
                      const next = [...prev] as [number, number, number];
                      next[idx] = Math.min(5, next[idx] + 1);
                      return next;
                    })
                  }
                  className="h-6 w-6 rounded border border-slate-200 text-xs font-mono hover:bg-slate-100 cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="lg:col-span-6 space-y-3">
        <div className="rounded border border-slate-200 bg-white p-3">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-medium text-slate-700">Kraft 预算占用 ∑ 2^(-lᵢ)</span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                isValidKraft ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {kraftSum.toFixed(3)} {isValidKraft ? '≤ 1 · 可构造前缀码' : '> 1 · 违背 Kraft 不等式'}
            </span>
          </div>
          <div className="h-2.5 w-full rounded-sm bg-slate-100 overflow-hidden">
            <div
              className={`h-full transition-all ${isValidKraft ? 'bg-emerald-600' : 'bg-rose-600'}`}
              style={{ width: `${Math.min(100, kraftSum * 100)}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded border border-slate-200 bg-white p-2">
            <div className="text-[11px] text-slate-500">信源熵 H(p)</div>
            <div className="font-mono text-sm font-semibold tabular-nums text-slate-900">{entropy.toFixed(3)} bit</div>
          </div>
          <div className="rounded border border-sky-200 bg-sky-50/50 p-2">
            <div className="text-[11px] text-sky-700">当前平均码长 L</div>
            <div className="font-mono text-sm font-semibold tabular-nums text-sky-900">{avgLen.toFixed(3)} bit</div>
          </div>
          <div className="rounded border border-amber-200 bg-amber-50/50 p-2">
            <div className="text-[11px] text-amber-800">失配惩罚 D(p‖r)</div>
            <div className="font-mono text-sm font-semibold tabular-nums text-amber-900">{klPenalty.toFixed(3)} bit</div>
          </div>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          {isValidKraft
            ? `恒等式验证：L - H(p) = ${(avgLen - entropy).toFixed(3)} bit = D(p‖r) (${klPenalty.toFixed(3)}) + log₂(1/c) (${Math.log2(1 / kraftSum).toFixed(3)})。`
            : '当前码长总和超出了 1，不存在任何唯一可译码（包括前缀码）能实现这组码长，请调长至少一个码字。'}
        </p>
      </div>
    </div>
  );
};

/**
 * 3. Rate-Distortion Curve R(D) Sandbox (Gaussian vs Binary Hamming)
 */
const RateDistortionWidget: React.FC = () => {
  const [mode, setMode] = useState<'gaussian' | 'binary'>('gaussian');
  const [distortion, setDistortion] = useState(0.25);

  const maxD = mode === 'gaussian' ? 1.2 : 0.6;
  const clampedD = Math.min(maxD, distortion);

  const calcR = (d: number) => {
    if (mode === 'gaussian') {
      if (d <= 0.02) return 2.82;
      if (d >= 1) return 0;
      return 0.5 * Math.log2(1 / d);
    }
    const p = 0.4;
    if (d >= p) return 0;
    return Math.max(0, hb(p) - hb(d));
  };

  const curR = calcR(clampedD);
  const width = 420;
  const height = 200;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 32;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const maxR = mode === 'gaussian' ? 3 : 1.1;

  const toX = (d: number) => padL + (d / maxD) * plotW;
  const toY = (r: number) => padT + (1 - Math.min(maxR, r) / maxR) * plotH;

  const curvePath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 1; i <= 80; i++) {
      const d = (maxD * i) / 80;
      pts.push(`${i === 1 ? 'M' : 'L'}${toX(d).toFixed(1)},${toY(calcR(d)).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [mode]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
      <div className="lg:col-span-7">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto bg-white rounded border border-slate-200">
          {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
            const val = frac * maxR;
            return (
              <g key={frac}>
                <line x1={padL} y1={toY(val)} x2={width - padR} y2={toY(val)} stroke="#E2E8F0" strokeDasharray="3 3" />
                <text x={padL - 8} y={toY(val) + 3.5} textAnchor="end" fontSize="10" fill="#64748B" className="font-mono">
                  {val.toFixed(1)}
                </text>
              </g>
            );
          })}
          <path d={curvePath} fill="none" stroke="#0284C7" strokeWidth="2.4" />
          <line x1={toX(clampedD)} y1={padT} x2={toX(clampedD)} y2={padT + plotH} stroke="#94A3B8" strokeDasharray="3 3" />
          <circle cx={toX(clampedD)} cy={toY(curR)} r="5" fill="#0284C7" />
          <text x={padL + plotW / 2} y={height - 6} textAnchor="middle" fontSize="9.5" fill="#475569">
            允许平均失真 D（{mode === 'gaussian' ? 'σ² = 1.0 平方误差' : 'p = 0.4 汉明失真'}）
          </text>
        </svg>
      </div>

      <div className="lg:col-span-5 space-y-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setMode('gaussian');
              setDistortion(0.25);
            }}
            className={`flex-1 rounded border px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
              mode === 'gaussian'
                ? 'border-sky-600 bg-sky-50 text-sky-900'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            高斯平方误差
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('binary');
              setDistortion(0.12);
            }}
            className={`flex-1 rounded border px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
              mode === 'binary'
                ? 'border-sky-600 bg-sky-50 text-sky-900'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            二元汉明失真
          </button>
        </div>

        <div>
          <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
            <label htmlFor="rd-slider">失真预算 D</label>
            <span className="font-mono tabular-nums text-sky-700">{clampedD.toFixed(2)}</span>
          </div>
          <input
            id="rd-slider"
            type="range"
            min={0.03}
            max={maxD}
            step={0.01}
            value={clampedD}
            onChange={(e) => setDistortion(Number(e.target.value))}
            className="w-full accent-sky-600 cursor-pointer"
          />
        </div>

        <div className="rounded border border-sky-200 bg-sky-50/50 p-3 flex items-center justify-between">
          <span className="text-xs text-sky-800">最低所需码率 R(D)</span>
          <span className="font-mono text-base font-bold tabular-nums text-sky-950">{curR.toFixed(3)} bit/符号</span>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          {curR === 0
            ? '已超过最大失真阈值 D_max：直接输出最优常数即可满足误差预算，所需传输码率为 0 bit！'
            : mode === 'gaussian'
              ? '高斯信源每多花 1 bit 速率，均方误差 D 降至原来的 1/4；若容量受限（如大模型参数不足），必然被迫向右滑向更高失真/幻觉区。'
              : '二元信源 R(D)=h_b(0.4)-h_b(D)：曲线严格下凸，斜率 -β 决定了信息瓶颈中的压缩权衡力度。'}
        </p>
      </div>
    </div>
  );
};

/**
 * 4. Fisher Information Curvature & Cramér-Rao Bound Visualizer
 */
const FisherCrbWidget: React.FC = () => {
  const [theta, setTheta] = useState(0.5);
  const [nSamples, setNSamples] = useState(40);

  const i1 = 1 / (theta * (1 - theta));
  const iN = nSamples * i1;
  const crb = 1 / iN;

  const width = 420;
  const height = 195;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 32;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const toX = (t: number) => padL + t * plotW;
  const toY = (v: number) => padT + (1 - Math.min(25, v) / 25) * plotH;

  const curvePath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 5; i <= 95; i++) {
      const t = i / 100;
      const val = 1 / (t * (1 - t));
      pts.push(`${i === 5 ? 'M' : 'L'}${toX(t).toFixed(1)},${toY(val).toFixed(1)}`);
    }
    return pts.join(' ');
  }, []);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
      <div className="lg:col-span-7">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto bg-white rounded border border-slate-200">
          {[0, 5, 10, 15, 20, 25].map((v) => (
            <g key={v}>
              <line x1={padL} y1={toY(v)} x2={width - padR} y2={toY(v)} stroke="#E2E8F0" strokeDasharray="3 3" />
              <text x={padL - 8} y={toY(v) + 3.5} textAnchor="end" fontSize="10" fill="#64748B" className="font-mono">
                {v}
              </text>
            </g>
          ))}
          <path d={curvePath} fill="none" stroke="#0284C7" strokeWidth="2.4" />
          <circle cx={toX(theta)} cy={toY(i1)} r="5" fill="#D97706" />
          <text x={padL + plotW / 2} y={height - 6} textAnchor="middle" fontSize="9.5" fill="#475569">
            伯努利参数 θ（单样本 Fisher 信息 I₁(θ) = 1 / [θ(1-θ)]）
          </text>
        </svg>
      </div>

      <div className="lg:col-span-5 space-y-3">
        <div>
          <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
            <label htmlFor="fisher-theta">真实参数 θ</label>
            <span className="font-mono tabular-nums text-sky-700">{theta.toFixed(2)}</span>
          </div>
          <input
            id="fisher-theta"
            type="range"
            min={0.08}
            max={0.92}
            step={0.02}
            value={theta}
            onChange={(e) => setTheta(Number(e.target.value))}
            className="w-full accent-sky-600 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
            <label htmlFor="fisher-n">独立样本量 n</label>
            <span className="font-mono tabular-nums text-sky-700">{nSamples} 次</span>
          </div>
          <input
            id="fisher-n"
            type="range"
            min={10}
            max={200}
            step={10}
            value={nSamples}
            onChange={(e) => setNSamples(Number(e.target.value))}
            className="w-full accent-sky-600 cursor-pointer"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded border border-amber-200 bg-amber-50/50 p-2">
            <div className="text-[11px] text-amber-800">单样本 I₁(θ)</div>
            <div className="font-mono text-sm font-semibold tabular-nums text-amber-950">{i1.toFixed(2)}</div>
          </div>
          <div className="rounded border border-sky-200 bg-sky-50/50 p-2">
            <div className="text-[11px] text-sky-800">CRB 方差下界</div>
            <div className="font-mono text-sm font-semibold tabular-nums text-sky-950">{crb.toFixed(5)}</div>
          </div>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          {Math.abs(theta - 0.5) < 0.08
            ? 'θ = 0.5 时伯努利不确定性最大，Fisher 信息取全局最小值 4，此时估计方差下界最大（最难精准估计）。'
            : '当 θ 靠近 0 或 1 时，轻微改动 θ 都会造成 KL 散度剧增（I₁ 飙升），因此自然梯度 F⁻¹∇L 会自动缩小步长避免冲过界！'}
        </p>
      </div>
    </div>
  );
};

/**
 * 5. Fourier Transform Time-Frequency Scaling Duality Sandbox
 */
const FourierPulseWidget: React.FC = () => {
  const [delta, setDelta] = useState(0.5); // half-width of rectangular pulse

  const width = 420;
  const height = 190;
  const padL = 34;
  const padR = 14;
  const padT = 18;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const fRange = 4; // [-4, 4] Hz
  const toFX = (f: number) => padL + ((f + fRange) / (2 * fRange)) * plotW;
  const toFY = (val: number) => padT + (1 - val / 2.2) * plotH;

  const sincPath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 160; i++) {
      const f = -fRange + (2 * fRange * i) / 160;
      const amp = Math.abs(f) < 1e-4 ? 2 * delta : Math.abs(Math.sin(2 * Math.PI * delta * f) / (Math.PI * f));
      pts.push(`${i === 0 ? 'M' : 'L'}${toFX(f).toFixed(1)},${toFY(amp).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [delta]);

  const firstZero = 1 / (2 * delta);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
      <div className="lg:col-span-7">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto bg-white rounded border border-slate-200">
          <line x1={padL} y1={toFY(0)} x2={width - padR} y2={toFY(0)} stroke="#CBD5E1" />
          <line x1={toFX(0)} y1={padT} x2={toFX(0)} y2={padT + plotH} stroke="#E2E8F0" />
          <path d={sincPath} fill="none" stroke="#0284C7" strokeWidth="2.2" />
          {firstZero <= fRange && (
            <>
              <circle cx={toFX(firstZero)} cy={toFY(0)} r="3.5" fill="#D97706" />
              <circle cx={toFX(-firstZero)} cy={toFY(0)} r="3.5" fill="#D97706" />
            </>
          )}
          <text x={padL + plotW / 2} y={height - 6} textAnchor="middle" fontSize="9.5" fill="#475569">
            频域幅度谱 |X(f)| = |sin(2πδf) / (πf)|（频率 f ∈ [-4, 4] Hz）
          </text>
        </svg>
      </div>

      <div className="lg:col-span-5 space-y-3">
        <div>
          <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
            <label htmlFor="ft-delta">时域矩形脉冲半宽 δ</label>
            <span className="font-mono tabular-nums text-sky-700">{delta.toFixed(2)} s（总宽 {(2 * delta).toFixed(2)} s）</span>
          </div>
          <input
            id="ft-delta"
            type="range"
            min={0.15}
            max={1.0}
            step={0.05}
            value={delta}
            onChange={(e) => setDelta(Number(e.target.value))}
            className="w-full accent-sky-600 cursor-pointer"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded border border-slate-200 bg-white p-2">
            <div className="text-[11px] text-slate-500">直流峰值 X(0)</div>
            <div className="font-mono text-sm font-semibold tabular-nums text-slate-900">{(2 * delta).toFixed(2)}</div>
          </div>
          <div className="rounded border border-amber-200 bg-amber-50/50 p-2">
            <div className="text-[11px] text-amber-800">首零点带宽 1/(2δ)</div>
            <div className="font-mono text-sm font-semibold tabular-nums text-amber-950">{firstZero.toFixed(2)} Hz</div>
          </div>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          拖动滑块压缩时域脉宽 δ：主瓣首零点 1/(2δ) 立刻向外扩张——这就是时频尺度反比律（不确定性原理的信号直觉）。
        </p>
      </div>
    </div>
  );
};

/**
 * 6. KL Divergence Asymmetry & Cross-Entropy Sandbox (for U02)
 */
const KlAsymmetryWidget: React.FC = () => {
  const [p, setP] = useState(0.2);
  const [q, setQ] = useState(0.75);

  const klBern = (a: number, b: number) => {
    const ca = Math.min(0.99, Math.max(0.01, a));
    const cb = Math.min(0.99, Math.max(0.01, b));
    return ca * Math.log2(ca / cb) + (1 - ca) * Math.log2((1 - ca) / (1 - cb));
  };

  const hP = hb(p);
  const dPQ = klBern(p, q);
  const dQP = klBern(q, p);
  const crossH = hP + dPQ;

  const width = 420;
  const height = 195;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 32;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const maxKl = 3.2;

  const toX = (val: number) => padL + val * plotW;
  const toY = (val: number) => padT + (1 - Math.min(maxKl, val) / maxKl) * plotH;

  const { forwardPath, reversePath } = useMemo(() => {
    const fPts: string[] = [];
    const rPts: string[] = [];
    for (let i = 3; i <= 97; i++) {
      const xVal = i / 100;
      fPts.push(`${i === 3 ? 'M' : 'L'}${toX(xVal).toFixed(1)},${toY(klBern(p, xVal)).toFixed(1)}`);
      rPts.push(`${i === 3 ? 'M' : 'L'}${toX(xVal).toFixed(1)},${toY(klBern(xVal, p)).toFixed(1)}`);
    }
    return { forwardPath: fPts.join(' '), reversePath: rPts.join(' ') };
  }, [p]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
      <div className="lg:col-span-7">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto bg-white rounded border border-slate-200">
          {[0, 0.8, 1.6, 2.4, 3.2].map((v) => (
            <g key={v}>
              <line x1={padL} y1={toY(v)} x2={width - padR} y2={toY(v)} stroke="#E2E8F0" strokeDasharray="3 3" />
              <text x={padL - 8} y={toY(v) + 3.5} textAnchor="end" fontSize="10" fill="#64748B" className="font-mono">
                {v.toFixed(1)}
              </text>
            </g>
          ))}
          <line x1={toX(p)} y1={padT} x2={toX(p)} y2={padT + plotH} stroke="#CBD5E1" strokeDasharray="4 3" />
          <path d={forwardPath} fill="none" stroke="#0284C7" strokeWidth="2.3" />
          <path d={reversePath} fill="none" stroke="#D97706" strokeWidth="2.1" strokeDasharray="5 3" />
          <circle cx={toX(q)} cy={toY(dPQ)} r="4.5" fill="#0284C7" />
          <circle cx={toX(q)} cy={toY(dQP)} r="4.5" fill="#D97706" />
          <text x={padL + plotW / 2} y={height - 6} textAnchor="middle" fontSize="9.5" fill="#475569">
            模型分布参数 q（固定真实分布 p = {p.toFixed(2)}，纵轴单位 bit）
          </text>
        </svg>
        <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-sky-600 inline-block" /> 正向 D(p‖q)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-amber-600 inline-block" /> 反向 D(q‖p)
          </span>
        </div>
      </div>

      <div className="lg:col-span-5 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
              <label htmlFor="kl-p">真实分布 p</label>
              <span className="font-mono tabular-nums text-sky-700">{p.toFixed(2)}</span>
            </div>
            <input
              id="kl-p"
              type="range"
              min={0.05}
              max={0.95}
              step={0.05}
              value={p}
              onChange={(e) => setP(Number(e.target.value))}
              className="w-full accent-sky-600 cursor-pointer"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
              <label htmlFor="kl-q">模型分布 q</label>
              <span className="font-mono tabular-nums text-amber-700">{q.toFixed(2)}</span>
            </div>
            <input
              id="kl-q"
              type="range"
              min={0.05}
              max={0.95}
              step={0.05}
              value={q}
              onChange={(e) => setQ(Number(e.target.value))}
              className="w-full accent-amber-600 cursor-pointer"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded border border-slate-200 bg-white p-2">
            <div className="text-[11px] text-slate-500">交叉熵 H(p,q)</div>
            <div className="font-mono text-sm font-semibold tabular-nums text-slate-900">{crossH.toFixed(3)}</div>
          </div>
          <div className="rounded border border-sky-200 bg-sky-50/50 p-2">
            <div className="text-[11px] text-sky-700">D(p‖q)</div>
            <div className="font-mono text-sm font-semibold tabular-nums text-sky-900">{dPQ.toFixed(3)}</div>
          </div>
          <div className="rounded border border-amber-200 bg-amber-50/50 p-2">
            <div className="text-[11px] text-amber-800">D(q‖p)</div>
            <div className="font-mono text-sm font-semibold tabular-nums text-amber-950">{dQP.toFixed(3)}</div>
          </div>
        </div>

        <p className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-700">
          {Math.abs(p - q) < 0.01
            ? '当 p = q 时，D(p‖q) = D(q‖p) = 0，此时交叉熵 H(p,q) 恰好等于最小下界 H(p) = ' + hP.toFixed(3) + ' bit。'
            : `直观验证非对称性：D(p‖q) = ${dPQ.toFixed(3)} ≠ D(q‖p) = ${dQP.toFixed(3)}；且交叉熵 H(p,q) = H(p) (${hP.toFixed(3)}) + D(p‖q) (${dPQ.toFixed(3)})。`}
        </p>
      </div>
    </div>
  );
};

/**
 * 7. MDL Occam's Razor Tradeoff Sandbox (for U07)
 */
const MdlTradeoffWidget: React.FC = () => {
  const [k, setK] = useState(6); // start in overfit region so both optimal k* and current k are clearly visible
  const [nSamples, setNSamples] = useState(60);

  // Synthetic true cubic-like data-generating process:
  // Residual coding length L(D|H) drops fast up to k=3, then marginally overfits noise
  const calcLengths = (deg: number, n: number) => {
    const bias = deg <= 3 ? 38 * Math.exp(-0.95 * (deg - 1)) : 38 * Math.exp(-1.9);
    const overfitGain = Math.min(deg, 9) * 0.42;
    const dataNll = (n / 60) * (46 + bias) - overfitGain;
    const bicTerm = 0.5 * deg * Math.log2(n / (2 * Math.PI));
    const geomTerm = 0.35 * deg * Math.log2(1 + 0.6 * deg); // Fisher geometric volume growth
    const comp = Math.max(0.5, bicTerm + geomTerm);
    return { dataNll, comp, total: dataNll + comp };
  };

  const points = useMemo(() => {
    return Array.from({ length: 9 }, (_, idx) => {
      const deg = idx + 1;
      return { deg, ...calcLengths(deg, nSamples) };
    });
  }, [nSamples]);

  const bestPoint = useMemo(
    () => points.reduce((best, cur) => (cur.total < best.total ? cur : best), points[0]),
    [points]
  );

  const cur = points[k - 1];
  const maxVal = Math.max(...points.map((pt) => pt.total)) * 1.08;

  const width = 420;
  const height = 208;
  const padL = 44;
  const padR = 16;
  const padT = 16;
  const padB = 40;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const toX = (deg: number) => padL + ((deg - 1) / 8) * plotW;
  const toY = (val: number) => padT + (1 - Math.min(maxVal, val) / maxVal) * plotH;

  const pathOf = (pick: (p: (typeof points)[number]) => number) =>
    points.map((pt, i) => `${i === 0 ? 'M' : 'L'}${toX(pt.deg).toFixed(1)},${toY(pick(pt)).toFixed(1)}`).join(' ');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
      <div className="lg:col-span-7">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto bg-white rounded border border-slate-200">
          {[0.25, 0.5, 0.75, 1].map((frac) => {
            const v = frac * maxVal;
            return (
              <g key={frac}>
                <line x1={padL} y1={toY(v)} x2={width - padR} y2={toY(v)} stroke="#E2E8F0" strokeDasharray="3 3" />
                <text x={padL - 8} y={toY(v) + 3.5} textAnchor="end" fontSize="10" fill="#64748B" className="font-mono">
                  {Math.round(v)}
                </text>
              </g>
            );
          })}
          {points.map((pt) => (
            <text key={pt.deg} x={toX(pt.deg)} y={height - 22} textAnchor="middle" fontSize="10" fill="#64748B" className="font-mono">
              k={pt.deg}
            </text>
          ))}
          <path d={pathOf((pt) => pt.dataNll)} fill="none" stroke="#94A3B8" strokeWidth="1.8" strokeDasharray="4 3" />
          <path d={pathOf((pt) => pt.comp)} fill="none" stroke="#D97706" strokeWidth="1.9" strokeDasharray="5 3" />
          <path d={pathOf((pt) => pt.total)} fill="none" stroke="#0284C7" strokeWidth="2.5" />

          {/* Optimal MDL minimum marker with outer emerald ring */}
          <circle cx={toX(bestPoint.deg)} cy={toY(bestPoint.total)} r="8.5" fill="none" stroke="#10B981" strokeWidth="1.8" />
          <circle cx={toX(bestPoint.deg)} cy={toY(bestPoint.total)} r="4.8" fill="#059669" />
          {/* Current selected k marker */}
          <circle cx={toX(cur.deg)} cy={toY(cur.total)} r="4.5" fill="#0284C7" stroke="#FFFFFF" strokeWidth="1.5" />

          <text x={padL + plotW / 2} y={height - 5} textAnchor="middle" fontSize="9.5" fill="#475569">
            模型参数维数 k（绿环 = MDL 最优维数 k* = {bestPoint.deg}）
          </text>
        </svg>
        <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-sky-600 inline-block" /> 总随机复杂度 −log P_nml
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-slate-400 inline-block" /> 拟合残差 L(D|H)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-amber-600 inline-block" /> 参数复杂度 COMP_n
          </span>
        </div>
      </div>

      <div className="lg:col-span-5 space-y-3">
        <div>
          <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
            <label htmlFor="mdl-k">候选模型自由参数数 k</label>
            <span className="font-mono tabular-nums text-sky-700 font-semibold">k = {k}</span>
          </div>
          <input
            id="mdl-k"
            type="range"
            min={1}
            max={9}
            step={1}
            value={k}
            onChange={(e) => setK(Number(e.target.value))}
            className="w-full accent-sky-600 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
            <label htmlFor="mdl-n">观测样本量 n</label>
            <span className="font-mono tabular-nums text-slate-700">{nSamples} 条</span>
          </div>
          <input
            id="mdl-n"
            type="range"
            min={20}
            max={180}
            step={20}
            value={nSamples}
            onChange={(e) => setNSamples(Number(e.target.value))}
            className="w-full accent-sky-600 cursor-pointer"
          />
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded border border-slate-200 bg-white p-2">
            <div className="text-[11px] text-slate-500">残差 L(D|H)</div>
            <div className="font-mono text-sm font-semibold tabular-nums text-slate-800">{cur.dataNll.toFixed(1)}</div>
          </div>
          <div className="rounded border border-amber-200 bg-amber-50/50 p-2">
            <div className="text-[11px] text-amber-800">复杂度 COMP</div>
            <div className="font-mono text-sm font-semibold tabular-nums text-amber-950">{cur.comp.toFixed(1)}</div>
          </div>
          <div className="rounded border border-sky-200 bg-sky-50/50 p-2">
            <div className="text-[11px] text-sky-700">总比特数</div>
            <div className="font-mono text-sm font-semibold tabular-nums text-sky-950">{cur.total.toFixed(1)}</div>
          </div>
        </div>

        <p className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-700">
          {k === bestPoint.deg
            ? `命中奥卡姆剃刀最优点 k* = ${bestPoint.deg}！纯 MLE 会一路选到 k=9（残差最低），但精细 MDL 惩罚了暴涨的复杂度。`
            : k < bestPoint.deg
              ? `当前 k = ${k} 处于欠拟合区：残差码长 L(D|H) 过大，增加参数带来的压缩收益远大于复杂度罚分。`
              : `当前 k = ${k} 进入过拟合区：新参数只是在背噪声，残差微降却让 COMP_n 大幅上升，总码长反而变长！`}
        </p>
      </div>
    </div>
  );
};

/**
 * 8. Sine-Wave Sampling Theorem & Aliasing Visualizer (for U09)
 */
const SamplingAliasingWidget: React.FC = () => {
  const [signalFreq, setSignalFreq] = useState(3.2);
  const [sampleRate, setSampleRate] = useState(4.0);
  const phase = Math.PI / 6;

  const info = useMemo(() => computeSineAliasing(signalFreq, sampleRate, phase), [signalFreq, sampleRate]);

  const width = 420;
  const height = 205;
  const padL = 36;
  const padR = 14;
  const padT = 18;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const tMax = 1.0;

  const toX = (t: number) => padL + (t / tMax) * plotW;
  const toY = (v: number) => padT + ((1.2 - v) / 2.4) * plotH;

  const { origPath, aliasPath, samples } = useMemo(() => {
    const oPts: string[] = [];
    const aPts: string[] = [];
    for (let i = 0; i <= 200; i++) {
      const t = (tMax * i) / 200;
      const yOrig = Math.sin(2 * Math.PI * signalFreq * t + phase);
      const yAlias = Math.sin(2 * Math.PI * info.aliasedFreq * t + info.aliasedPhase);
      oPts.push(`${i === 0 ? 'M' : 'L'}${toX(t).toFixed(1)},${toY(yOrig).toFixed(1)}`);
      aPts.push(`${i === 0 ? 'M' : 'L'}${toX(t).toFixed(1)},${toY(yAlias).toFixed(1)}`);
    }
    const pts: Array<{ t: number; y: number }> = [];
    const step = 1 / sampleRate;
    for (let n = 0; n * step <= tMax + 1e-6; n++) {
      const t = n * step;
      pts.push({ t, y: Math.sin(2 * Math.PI * signalFreq * t + phase) });
    }
    return { origPath: oPts.join(' '), aliasPath: aPts.join(' '), samples: pts };
  }, [signalFreq, sampleRate, info.aliasedFreq, info.aliasedPhase]);

  const statusBadge =
    info.status === 'safe'
      ? { text: '满足奈奎斯特条件 · 无混叠', cls: 'text-emerald-700 border-emerald-200 bg-emerald-50/70' }
      : info.status === 'critical'
        ? { text: '临界半周期 Δ = 1/(2f) · 不可唯一重构', cls: 'text-amber-800 border-amber-200 bg-amber-50/70' }
        : { text: '欠抽样混叠 · 高频伪装成低频波', cls: 'text-rose-700 border-rose-200 bg-rose-50/70' };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
      <div className="lg:col-span-7">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto bg-white rounded border border-slate-200">
          {[-1, 0, 1].map((v) => (
            <g key={v}>
              <line
                x1={padL}
                y1={toY(v)}
                x2={width - padR}
                y2={toY(v)}
                stroke={v === 0 ? '#CBD5E1' : '#E2E8F0'}
                strokeDasharray={v === 0 ? undefined : '3 3'}
              />
              <text x={padL - 7} y={toY(v) + 3.5} textAnchor="end" fontSize="9.5" fill="#64748B" className="font-mono">
                {v}
              </text>
            </g>
          ))}
          <path d={origPath} fill="none" stroke="#94A3B8" strokeWidth="1.6" strokeDasharray="4 3" />
          <path
            d={aliasPath}
            fill="none"
            stroke={info.status === 'safe' ? '#059669' : '#E11D48'}
            strokeWidth="2.3"
          />
          {samples.map((s, idx) => (
            <g key={idx}>
              <line x1={toX(s.t)} y1={toY(0)} x2={toX(s.t)} y2={toY(s.y)} stroke="#0284C7" strokeWidth="1.2" opacity="0.65" />
              <circle cx={toX(s.t)} cy={toY(s.y)} r="3.6" fill="#0284C7" stroke="#FFFFFF" strokeWidth="1" />
            </g>
          ))}
          <text x={padL + plotW / 2} y={height - 7} textAnchor="middle" fontSize="9.5" fill="#475569">
            时间 t ∈ [0, 1] s（采样间隔 Δ = {info.delta.toFixed(2)} s，折叠频率 f_s/2 = {info.foldFreq.toFixed(1)} Hz）
          </text>
        </svg>
        <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-slate-400 inline-block" /> 原连续正弦波 ({signalFreq.toFixed(1)} Hz)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className={`h-0.5 w-4 inline-block ${info.status === 'safe' ? 'bg-emerald-600' : 'bg-rose-600'}`} />
            {info.status === 'safe' ? '无失真重构波' : `混叠伪装波 (${info.aliasedFreq.toFixed(1)} Hz)`}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-600 inline-block" /> 离散抽样点 s(nΔ)
          </span>
        </div>
      </div>

      <div className="lg:col-span-5 space-y-3">
        <div>
          <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
            <label htmlFor="samp-f">信号频率 f</label>
            <span className="font-mono tabular-nums text-sky-700 font-semibold">{signalFreq.toFixed(1)} Hz</span>
          </div>
          <input
            id="samp-f"
            type="range"
            min={0.5}
            max={5.0}
            step={0.1}
            value={signalFreq}
            onChange={(e) => setSignalFreq(Number(e.target.value))}
            className="w-full accent-sky-600 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
            <label htmlFor="samp-fs">抽样频率 f_s = 1/Δ</label>
            <span className="font-mono tabular-nums text-sky-700 font-semibold">{sampleRate.toFixed(1)} Hz</span>
          </div>
          <input
            id="samp-fs"
            type="range"
            min={1.5}
            max={10.0}
            step={0.1}
            value={sampleRate}
            onChange={(e) => setSampleRate(Number(e.target.value))}
            className="w-full accent-sky-600 cursor-pointer"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded border border-slate-200 bg-white p-2">
            <div className="text-[11px] text-slate-500">奈奎斯特率 2f</div>
            <div className="font-mono text-sm font-semibold tabular-nums text-slate-900">{info.nyquistRate.toFixed(1)} Hz</div>
          </div>
          <div className={`rounded border p-2 ${info.status === 'safe' ? 'border-emerald-200 bg-emerald-50/50' : 'border-rose-200 bg-rose-50/50'}`}>
            <div className={`text-[11px] ${info.status === 'safe' ? 'text-emerald-700' : 'text-rose-700'}`}>重构表观频率</div>
            <div className={`font-mono text-sm font-semibold tabular-nums ${info.status === 'safe' ? 'text-emerald-900' : 'text-rose-900'}`}>
              {info.aliasedFreq.toFixed(1)} Hz
            </div>
          </div>
        </div>

        <p className={`rounded border px-3 py-2 text-xs leading-relaxed ${statusBadge.cls}`}>
          <strong className="font-semibold">{statusBadge.text}</strong>：
          {info.status === 'safe'
            ? `当前 f_s = ${sampleRate.toFixed(1)} > 2f = ${info.nyquistRate.toFixed(1)} Hz，所有离散蓝点唯一锁定原始正弦波。`
            : info.status === 'critical'
              ? `恰好落在临界点 f_s = 2f，不同振幅与初相可产生完全相同的离散蓝点，违反严格不等式 Δ < 1/(2f)。`
              : `蓝点同时完美落在 ${info.aliasedFreq.toFixed(1)} Hz 的红线上${info.phaseFlipped ? '（且因负折返触发了相位翻转 φ₁ = π − φ）' : ''}，把 f_s 拖到 ${(info.nyquistRate + 0.1).toFixed(1)} Hz 以上即可消除混叠！`}
        </p>
      </div>
    </div>
  );
};

/**
 * 9. 1D Scalar Kalman Filter Interactive Lab (for U10)
 */
const Kalman1DWidget: React.FC = () => {
  const [processQ, setProcessQ] = useState(0.08);
  const [measureR, setMeasureR] = useState(0.8);

  const sim = useMemo(() => simulateKalman1D(processQ, measureR), [processQ, measureR]);

  const width = 420;
  const height = 210;
  const padL = 36;
  const padR = 14;
  const padT = 16;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const yMin = -3.4;
  const yMax = 3.8;
  const nMax = sim.points.length - 1;
  const toX = (k: number) => padL + (k / nMax) * plotW;
  const toY = (v: number) => padT + (1 - (Math.max(yMin, Math.min(yMax, v)) - yMin) / (yMax - yMin)) * plotH;

  const truthPath = sim.points.map((pt, i) => `${i === 0 ? 'M' : 'L'}${toX(pt.k).toFixed(1)},${toY(pt.truth).toFixed(1)}`).join(' ');
  const kfPath = sim.points.map((pt, i) => `${i === 0 ? 'M' : 'L'}${toX(pt.k).toFixed(1)},${toY(pt.estimate).toFixed(1)}`).join(' ');

  const regimeNote =
    sim.steadyGain > 0.72
      ? '高增益区（信任观测）：K_∞ 偏大，估计几乎紧贴带噪传感器读数，响应快但噪声抑制弱。'
      : sim.steadyGain < 0.18
        ? '低增益区（信任模型）：K_∞ 很小，曲线极其平滑但面对真实状态拐点会产生明显追踪滞后。'
        : '均衡融合区：卡尔曼增益按 Q 与 R 的比值自动折中，既滤掉大部分观测抖动，又紧跟状态轨迹。';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
      <div className="lg:col-span-7">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto bg-white rounded border border-slate-200">
          {[-2, 0, 2].map((v) => (
            <g key={v}>
              <line x1={padL} y1={toY(v)} x2={width - padR} y2={toY(v)} stroke="#E2E8F0" strokeDasharray="3 3" />
              <text x={padL - 7} y={toY(v) + 3.5} textAnchor="end" fontSize="9.5" fill="#64748B" className="font-mono">
                {v}
              </text>
            </g>
          ))}
          {sim.points.map((pt) => (
            <circle key={pt.k} cx={toX(pt.k)} cy={toY(pt.measurement)} r="2.6" fill="#F59E0B" opacity="0.72" />
          ))}
          <path d={truthPath} fill="none" stroke="#64748B" strokeWidth="1.8" strokeDasharray="4 3" />
          <path d={kfPath} fill="none" stroke="#0284C7" strokeWidth="2.4" />
          <text x={padL + plotW / 2} y={height - 7} textAnchor="middle" fontSize="9.5" fill="#475569">
            离散时间步 k = 0 … {nMax}（标量状态空间 Φ = 1, H = 1）
          </text>
        </svg>
        <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-slate-500 inline-block" /> 真实状态 x_k
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500 inline-block" /> 带噪观测 z_k
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-sky-600 inline-block" /> 卡尔曼滤波估计 x̂_(k|k)
          </span>
        </div>
      </div>

      <div className="lg:col-span-5 space-y-3">
        <div>
          <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
            <label htmlFor="kf-q">过程噪声方差 Q（模型不确定性）</label>
            <span className="font-mono tabular-nums text-sky-700 font-semibold">{processQ.toFixed(2)}</span>
          </div>
          <input
            id="kf-q"
            type="range"
            min={0.01}
            max={1.5}
            step={0.01}
            value={processQ}
            onChange={(e) => setProcessQ(Number(e.target.value))}
            className="w-full accent-sky-600 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
            <label htmlFor="kf-r">观测噪声方差 R（传感器抖动）</label>
            <span className="font-mono tabular-nums text-amber-700 font-semibold">{measureR.toFixed(2)}</span>
          </div>
          <input
            id="kf-r"
            type="range"
            min={0.05}
            max={2.5}
            step={0.05}
            value={measureR}
            onChange={(e) => setMeasureR(Number(e.target.value))}
            className="w-full accent-amber-600 cursor-pointer"
          />
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded border border-sky-200 bg-sky-50/50 p-2">
            <div className="text-[11px] text-sky-700">稳态增益 K_∞</div>
            <div className="font-mono text-sm font-semibold tabular-nums text-sky-950">{sim.steadyGain.toFixed(3)}</div>
          </div>
          <div className="rounded border border-slate-200 bg-white p-2">
            <div className="text-[11px] text-slate-500">原始观测 MSE</div>
            <div className="font-mono text-sm font-semibold tabular-nums text-slate-800">{sim.rawMse.toFixed(3)}</div>
          </div>
          <div className="rounded border border-emerald-200 bg-emerald-50/50 p-2">
            <div className="text-[11px] text-emerald-700">滤波后 MSE</div>
            <div className="font-mono text-sm font-semibold tabular-nums text-emerald-900">{sim.kfMse.toFixed(3)}</div>
          </div>
        </div>

        <p className="rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-700">
          {regimeNote} 当前稳态后验方差 P_∞ = <span className="font-mono font-semibold">{sim.steadyVariance.toFixed(3)}</span>
          {sim.mseReductionPct >= 0
            ? `，滤波使均方误差降低 ${sim.mseReductionPct.toFixed(1)}%。`
            : '（当前 Q 相对变化率过小导致滞后误差高于观测噪声，可适当调大 Q）。'}
        </p>
      </div>
    </div>
  );
};

/**
 * 10. Single-Qubit Superposition, Measurement Basis (Z vs X) & Double-H Interference Sandbox (U11)
 */
const QuantumQubitWidget: React.FC = () => {
  const [thetaDeg, setThetaDeg] = useState(0);
  const [phiDeg, setPhiDeg] = useState(0);
  const [midMeasure, setMidMeasure] = useState(false);

  const obs = useMemo(
    () => computeQubitObservables({ thetaDeg, phiDeg, midMeasure }),
    [thetaDeg, phiDeg, midMeasure],
  );

  // Project Bloch vector onto clean 2D XZ cross-section SVG (center 72, 72, radius 52)
  const cx = 72;
  const cy = 72;
  const r = 52;
  const tipX = cx + r * obs.blochX;
  const tipY = cy - r * obs.blochZ;

  const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
        <div className="space-y-3">
          {/* Quick Presets */}
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: '|0⟩ 北极', theta: 0, phi: 0 },
              { label: '|+⟩ (+45°)', theta: 90, phi: 0 },
              { label: '|−⟩ (−45°)', theta: 90, phi: 180 },
              { label: '|1⟩ 南极', theta: 180, phi: 0 },
            ].map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setThetaDeg(preset.theta);
                  setPhiDeg(preset.phi);
                }}
                className="rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-mono text-slate-700 hover:border-sky-400 hover:text-sky-800 transition-colors cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <label className="block text-xs text-slate-700">
            <div className="flex justify-between mb-1">
              <span>布洛赫极角 θ（决定 Z 基概率）</span>
              <span className="font-mono font-semibold text-sky-800">{thetaDeg}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={180}
              step={5}
              value={thetaDeg}
              onChange={(e) => setThetaDeg(Number(e.target.value))}
              className="w-full accent-sky-700 cursor-pointer"
            />
          </label>

          <label className="block text-xs text-slate-700">
            <div className="flex justify-between mb-1">
              <span>相对相位 φ（影响 X 基 / 干涉）</span>
              <span className="font-mono font-semibold text-indigo-700">{phiDeg}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={360}
              step={15}
              value={phiDeg}
              onChange={(e) => setPhiDeg(Number(e.target.value))}
              className="w-full accent-indigo-600 cursor-pointer"
            />
          </label>

          <div className="rounded-lg border border-slate-200 bg-white p-2.5 flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-semibold text-slate-900">双 H 门干涉实验开关</div>
              <div className="text-[11px] text-slate-500">
                {midMeasure ? '实验 B：两次 H 门中途测量（破坏相干性）' : '实验 A：保留量子相干性（H·H = I）'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMidMeasure((prev) => !prev)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                midMeasure
                  ? 'bg-amber-600 text-white hover:bg-amber-700'
                  : 'bg-sky-700 text-white hover:bg-sky-800'
              }`}
            >
              {midMeasure ? '已开启中途测量' : '切换中途测量'}
            </button>
          </div>
        </div>

        {/* Visual Bloch Cross-Section + Born Probability Readouts */}
        <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-3">
          <div className="flex items-center gap-4">
            <svg
              viewBox="0 0 144 144"
              className="w-28 h-28 shrink-0"
              role="img"
              aria-label="布洛赫球 XZ 截面状态矢量"
            >
              <circle cx={cx} cy={cy} r={r} fill="none" stroke="#CBD5E1" strokeWidth="1.5" />
              <ellipse cx={cx} cy={cy} rx={r} ry={14} fill="none" stroke="#E2E8F0" strokeDasharray="3 3" />
              <line x1={cx} y1={14} x2={cx} y2={130} stroke="#94A3B8" strokeWidth="1" />
              <line x1={14} y1={cy} x2={130} y2={cy} stroke="#94A3B8" strokeWidth="1" />
              <text x={cx} y={11} textAnchor="middle" className="fill-slate-600 text-[10px] font-mono">|0⟩</text>
              <text x={cx} y={141} textAnchor="middle" className="fill-slate-600 text-[10px] font-mono">|1⟩</text>
              <text x={135} y={cy + 3} textAnchor="middle" className="fill-indigo-600 text-[9px] font-mono">|+⟩</text>
              <text x={9} y={cy + 3} textAnchor="middle" className="fill-indigo-600 text-[9px] font-mono">|−⟩</text>
              <line x1={cx} y1={cy} x2={tipX} y2={tipY} stroke="#0369A1" strokeWidth="2.5" strokeLinecap="round" />
              <circle cx={tipX} cy={tipY} r={4.5} fill="#0284C7" />
            </svg>

            <div className="flex-1 space-y-2 text-xs">
              <div>
                <div className="flex justify-between text-[11px] text-slate-600 mb-0.5">
                  <span>Z 基（水平 / 竖直）</span>
                  <span className="font-mono font-semibold text-slate-900">
                    0: {pct(obs.p0Z)} · 1: {pct(obs.p1Z)}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden flex">
                  <div className="bg-sky-600 h-full transition-all" style={{ width: pct(obs.p0Z) }} />
                  <div className="bg-slate-300 h-full transition-all" style={{ width: pct(obs.p1Z) }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-slate-600 mb-0.5">
                  <span>X 基（+45° / −45°）</span>
                  <span className="font-mono font-semibold text-indigo-800">
                    +: {pct(obs.pPlusX)} · −: {pct(obs.pMinusX)}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden flex">
                  <div className="bg-indigo-600 h-full transition-all" style={{ width: pct(obs.pPlusX) }} />
                  <div className="bg-rose-400 h-full transition-all" style={{ width: pct(obs.pMinusX) }} />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-slate-600 mb-0.5">
                  <span>双 H 门后测得 |0⟩</span>
                  <span className={`font-mono font-bold ${midMeasure ? 'text-amber-700' : 'text-emerald-700'}`}>
                    P(0) = {pct(obs.doubleHP0)}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden flex">
                  <div
                    className={`${midMeasure ? 'bg-amber-500' : 'bg-emerald-600'} h-full transition-all`}
                    style={{ width: pct(obs.doubleHP0) }}
                  />
                </div>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-600 leading-relaxed border-t border-slate-100 pt-2">
            {thetaDeg === 90
              ? `当前处于赤道叠加态：Z 基下永远五五开，但调节相对相位 φ（${phiDeg}°）会直接反转 X 基（±45°）的探测概率！`
              : midMeasure
                ? '中途测量已记录路径并破坏相干性，无论初态是什么，经第二次 H 门后都退化为 50% / 50% 经典随机分布。'
                : '未中途测量时量子相干性完整保留（H² = I），初态 |0⟩ 经两次 H 门相长干涉后精确以 100% 回到 |0⟩。'}
          </p>
        </div>
      </div>
    </div>
  );
};

interface InteractiveWidgetHostProps {
  widgetId: WidgetId;
}

const WIDGET_META: Record<WidgetId, { title: string; subtitle: string }> = {
  'i-diagram': {
    title: '交互图解 · 信息度量 I-diagram 维恩图（点击任意区域看白话含义）',
    subtitle: '拖动相关性滑块观察条件熵、互信息与联合熵的面积变化，一键切换三元异或门反例',
  },
  'entropy-bsc': {
    title: '交互沙盒 · 二元熵与 BSC / BEC 信道容量对比',
    subtitle: '拖动参数实时观察翻转与擦除对信道容量的边界影响',
  },
  'kl-asymmetry': {
    title: '交互沙盒 · 交叉熵与 KL 散度非对称性实验室',
    subtitle: '调节真实分布 p 与模型分布 q，直观验证 D(p‖q) ≠ D(q‖p) 与 H(p,q) = H(p) + D(p‖q)',
  },
  'kraft-huffman': {
    title: '交互沙盒 · Kraft 预算与失配 KL 惩罚验证器',
    subtitle: '调整分布与码长，直观验证 L - H(p) = D(p‖r) + log₂(1/c)',
  },
  'huffman-tree': {
    title: '交互图解 · Huffman 树一步步合并动画演示器',
    subtitle: '点击「下一步合并」亲眼看最小概率节点如何长成最优前缀码树，实时对照香农熵下界',
  },
  'rate-distortion': {
    title: '交互沙盒 · 率失真函数 R(D) 下凸曲线与零码率边界',
    subtitle: '切换高斯/二元信源，观察失真预算与最小编码速率的权衡',
  },
  'fisher-crb': {
    title: '交互沙盒 · Fisher 信息曲率与 Cramér-Rao 下界',
    subtitle: '调节真实参数 θ 与样本数 n，观察估计方差极限变化',
  },
  'mdl-tradeoff': {
    title: '交互沙盒 · 精细 MDL 奥卡姆剃刀与参数复杂度权衡',
    subtitle: '滑动模型维数 k 与样本量 n，实时观察拟合残差与参数复杂度 COMP_n 如何交叉定出最优模型',
  },
  'fourier-synth': {
    title: '交互图解 · 傅里叶时域波形拆解与双边频谱联动',
    subtitle: '拖动直流与各次谐波振幅，直观体会“时域一团波形 ↔ 频域几根干净竖线”',
  },
  'fourier-pulse': {
    title: '交互沙盒 · 矩形脉冲与 sinc 频谱的时频尺度对偶',
    subtitle: '压缩或拉宽时域脉冲，观察频谱主瓣的反向缩放',
  },
  'sampling-aliasing': {
    title: '交互沙盒 · 正弦波抽样定理与频谱混叠折返实验室',
    subtitle: '调节信号频率 f 与抽样率 f_s，直观看见欠抽样混叠伪装波与严格奈奎斯特界 f_s > 2f',
  },
  'kalman-loop': {
    title: '交互图解 · 卡尔曼滤波“预测 → 观测 → 高斯融合”一图秒懂',
    subtitle: '拖动预测方差 P⁻ 与传感器抖动 R，直观看到融合后的绿色后验峰为什么永远比两边都更窄更准',
  },
  'kalman-1d': {
    title: '交互沙盒 · 一维卡尔曼滤波预测–校正与增益权衡实验室',
    subtitle: '调节过程噪声方差 Q 与观测噪声方差 R，实时观察稳态增益 K_∞ 与均方误差降噪效果',
  },
  'quantum-qubit': {
    title: '交互沙盒 · 单量子比特布洛赫球、测量基（Z/X）与双 H 门干涉实验',
    subtitle: '拖动极角 θ 与相对相位 φ，切换“中途测量”亲眼验证量子相干叠加与经典随机性的本质区别',
  },
};

export const InteractiveWidgetHost: React.FC<InteractiveWidgetHostProps> = ({ widgetId }) => {
  const [resetKey, setResetKey] = useState(0);
  const meta = WIDGET_META[widgetId];

  return (
    <section className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 my-4">
      <div className="flex items-start justify-between gap-3 mb-3 pb-2.5 border-b border-slate-200/80">
        <div>
          <h4 className="text-sm font-semibold text-slate-900">{meta.title}</h4>
          <p className="text-xs text-slate-500 mt-0.5">{meta.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => setResetKey((k) => k + 1)}
          className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600 hover:text-slate-900 hover:border-slate-300 transition-colors cursor-pointer shrink-0"
        >
          <RotateCcw className="h-3 w-3" />
          重置
        </button>
      </div>

      <div key={resetKey}>
        {widgetId === 'i-diagram' && <IDiagramWidget />}
        {widgetId === 'entropy-bsc' && <EntropyBscWidget />}
        {widgetId === 'kl-asymmetry' && <KlAsymmetryWidget />}
        {widgetId === 'kraft-huffman' && <KraftHuffmanWidget />}
        {widgetId === 'huffman-tree' && <HuffmanTreeWidget />}
        {widgetId === 'rate-distortion' && <RateDistortionWidget />}
        {widgetId === 'fisher-crb' && <FisherCrbWidget />}
        {widgetId === 'mdl-tradeoff' && <MdlTradeoffWidget />}
        {widgetId === 'fourier-synth' && <FourierSynthWidget />}
        {widgetId === 'fourier-pulse' && <FourierPulseWidget />}
        {widgetId === 'sampling-aliasing' && <SamplingAliasingWidget />}
        {widgetId === 'kalman-loop' && <KalmanLoopWidget />}
        {widgetId === 'kalman-1d' && <Kalman1DWidget />}
        {widgetId === 'quantum-qubit' && <QuantumQubitWidget />}
      </div>
    </section>
  );
};
