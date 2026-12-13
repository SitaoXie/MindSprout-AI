import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react';
import { buildHuffmanWalkthrough, computeGaussianFusion, type HuffmanNode } from '../utils/visualMath';

type IDiagramRegion = 'hx_given_y' | 'mutual' | 'hy_given_x' | 'joint';

/**
 * 1. Interactive I-diagram (Venn diagram for Entropy, Conditional Entropy, Mutual Information + XOR mode)
 */
export const IDiagramWidget: React.FC = () => {
  const [mode, setMode] = useState<'2var' | 'xor'>('2var');
  const [overlap, setOverlap] = useState(0.45); // I(X;Y) in [0, 1] for H(X)=H(Y)=1 bit
  const [selected, setSelected] = useState<IDiagramRegion>('mutual');

  const hX = 1.0;
  const hY = 1.0;
  const mi = overlap;
  const hXgivenY = hX - mi;
  const hYgivenX = hY - mi;
  const hJoint = hX + hY - mi;

  // Circle centers move closer as mutual information grows
  const maxSep = 112;
  const sep = maxSep * (1 - 0.85 * overlap);
  const cx1 = 190 - sep / 2;
  const cx2 = 190 + sep / 2;
  const cy = 104;
  const r = 64;

  const regionDetails: Record<
    IDiagramRegion,
    { label: string; formula: string; value: number; plain: string }
  > = {
    hx_given_y: {
      label: '左月牙 · 条件熵 H(X|Y)',
      formula: 'H(X|Y) = H(X) − I(X;Y)',
      value: hXgivenY,
      plain: '即使已经看到了 Y，关于 X 依然没搞清楚的那部分剩余不确定性。',
    },
    mutual: {
      label: '中间重叠 · 互信息 I(X;Y)',
      formula: 'I(X;Y) = H(X) + H(Y) − H(X,Y)',
      value: mi,
      plain: 'X 和 Y 共享的信息！拉大相关性滑块时，两圆靠拢，重叠面积就是互信息。',
    },
    hy_given_x: {
      label: '右月牙 · 条件熵 H(Y|X)',
      formula: 'H(Y|X) = H(Y) − I(X;Y)',
      value: hYgivenX,
      plain: '即使已经知道了 X，输出 Y 仍然存在的额外随机性（例如信道噪声）。',
    },
    joint: {
      label: '两圆合并 · 联合熵 H(X,Y)',
      formula: 'H(X,Y) = H(X) + H(Y|X)',
      value: hJoint,
      plain: '把 (X,Y) 打包看成一个整体时的总不确定性；注意重叠部分只能算一次！',
    },
  };

  const activeInfo = regionDetails[selected];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="维恩图场景切换" className="inline-flex rounded-md border border-slate-200 bg-white p-0.5 text-xs">
          <button
            type="button"
            aria-pressed={mode === '2var'}
            onClick={() => setMode('2var')}
            className={`rounded px-2.5 py-1 font-medium cursor-pointer transition-colors ${
              mode === '2var' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            二元基础图（先看懂这个）
          </button>
          <button
            type="button"
            aria-pressed={mode === 'xor'}
            onClick={() => setMode('xor')}
            className={`rounded px-2.5 py-1 font-medium cursor-pointer transition-colors ${
              mode === 'xor' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            三元异或门反例（为何可为负）
          </button>
        </div>
        <span className="text-xs text-slate-500">点击任意按钮或拖动滑块查看区域含义</span>
      </div>

      {mode === '2var' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-7">
            <svg viewBox="0 0 380 210" className="w-full h-auto rounded border border-slate-200 bg-white">
              <defs>
                <clipPath id="id-clip-left">
                  <circle cx={cx1} cy={cy} r={r} />
                </clipPath>
                <clipPath id="id-clip-right">
                  <circle cx={cx2} cy={cy} r={r} />
                </clipPath>
              </defs>

              {/* Base Circles */}
              <circle
                cx={cx1}
                cy={cy}
                r={r}
                fill={selected === 'hx_given_y' || selected === 'joint' ? '#BAE6FD' : '#E0F2FE'}
                fillOpacity={selected === 'hx_given_y' || selected === 'joint' ? 0.85 : 0.55}
                stroke="#0284C7"
                strokeWidth="2"
              />
              <circle
                cx={cx2}
                cy={cy}
                r={r}
                fill={selected === 'hy_given_x' || selected === 'joint' ? '#A7F3D0' : '#D1FAE5'}
                fillOpacity={selected === 'hy_given_x' || selected === 'joint' ? 0.85 : 0.55}
                stroke="#059669"
                strokeWidth="2"
              />

              {/* Overlap lens highlight */}
              <g clipPath="url(#id-clip-left)">
                <circle
                  cx={cx2}
                  cy={cy}
                  r={r}
                  fill={selected === 'mutual' ? '#0284C7' : selected === 'joint' ? '#38BDF8' : '#7DD3FC'}
                  fillOpacity={selected === 'mutual' ? 0.45 : 0.35}
                />
              </g>

              {/* Labels */}
              <text x={cx1 - r * 0.48} y={cy - 4} textAnchor="middle" fontSize="11.5" fontWeight="600" fill="#0369A1">
                H(X|Y)
              </text>
              <text x={cx1 - r * 0.48} y={cy + 13} textAnchor="middle" fontSize="11" className="font-mono" fill="#0369A1">
                {hXgivenY.toFixed(2)}
              </text>

              <text x={cx2 + r * 0.48} y={cy - 4} textAnchor="middle" fontSize="11.5" fontWeight="600" fill="#047857">
                H(Y|X)
              </text>
              <text x={cx2 + r * 0.48} y={cy + 13} textAnchor="middle" fontSize="11" className="font-mono" fill="#047857">
                {hYgivenX.toFixed(2)}
              </text>

              {overlap > 0.08 && (
                <>
                  <text x={190} y={cy - 4} textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0F172A">
                    I(X;Y)
                  </text>
                  <text x={190} y={cy + 13} textAnchor="middle" fontSize="11" className="font-mono" fill="#0F172A">
                    {mi.toFixed(2)}
                  </text>
                </>
              )}

              <text x={cx1} y={24} textAnchor="middle" fontSize="12" fontWeight="600" fill="#0284C7">
                H(X) = 1.00 bit
              </text>
              <text x={cx2} y={24} textAnchor="middle" fontSize="12" fontWeight="600" fill="#059669">
                H(Y) = 1.00 bit
              </text>
              <text x={190} y={194} textAnchor="middle" fontSize="11" fill="#475569" className="font-mono">
                联合总面积 H(X,Y) = {hJoint.toFixed(2)} bit
              </text>
            </svg>
          </div>

          <div className="lg:col-span-5 space-y-3">
            <div>
              <label htmlFor="idiagram-overlap" className="flex items-center justify-between text-xs font-medium text-slate-700 mb-1">
                <span>X 与 Y 的相关程度（互信息）</span>
                <span className="font-mono tabular-nums text-sky-700">{mi.toFixed(2)} bit</span>
              </label>
              <input
                id="idiagram-overlap"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={overlap}
                onChange={(e) => setOverlap(Number(e.target.value))}
                className="w-full accent-sky-700 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-slate-400 mt-0.5">
                <span>0（完全独立）</span>
                <span>1（完全决定）</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'mutual', label: '互信息 I(X;Y)' },
                  { id: 'hx_given_y', label: '条件熵 H(X|Y)' },
                  { id: 'hy_given_x', label: '条件熵 H(Y|X)' },
                  { id: 'joint', label: '联合熵 H(X,Y)' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelected(item.id)}
                  className={`rounded border px-2.5 py-1.5 text-xs font-medium text-left transition-colors cursor-pointer ${
                    selected === item.id
                      ? 'border-sky-600 bg-sky-50 text-sky-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="rounded-md border border-slate-200 bg-white p-3 space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">{activeInfo.label}</span>
                <span className="font-mono tabular-nums font-semibold text-sky-700">
                  {activeInfo.value.toFixed(2)} bit
                </span>
              </div>
              <div className="font-mono text-[11px] text-slate-500">{activeInfo.formula}</div>
              <p className="text-slate-600 leading-relaxed pt-0.5">{activeInfo.plain}</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-7">
            <svg viewBox="0 0 380 220" className="w-full h-auto rounded border border-slate-200 bg-white">
              {/* 3-circle Venn for X1, X2, X3 = X1 XOR X2 */}
              <circle cx={155} cy={95} r={58} fill="#E0F2FE" fillOpacity={0.55} stroke="#0284C7" strokeWidth="1.8" />
              <circle cx={225} cy={95} r={58} fill="#D1FAE5" fillOpacity={0.55} stroke="#059669" strokeWidth="1.8" />
              <circle cx={190} cy={145} r={58} fill="#FEF3C7" fillOpacity={0.55} stroke="#D97706" strokeWidth="1.8" />

              <text x={115} y={42} fontSize="11.5" fontWeight="600" fill="#0284C7">X₁ ~ Bern(0.5)</text>
              <text x={218} y={42} fontSize="11.5" fontWeight="600" fill="#059669">X₂ ~ Bern(0.5)</text>
              <text x={190} y={214} textAnchor="middle" fontSize="11.5" fontWeight="600" fill="#B45309">X₃ = X₁ ⊕ X₂</text>

              {/* Outer exclusive regions = 0 */}
              <text x={122} y={90} textAnchor="middle" fontSize="11" className="font-mono" fill="#64748B">0</text>
              <text x={258} y={90} textAnchor="middle" fontSize="11" className="font-mono" fill="#64748B">0</text>
              <text x={190} y={182} textAnchor="middle" fontSize="11" className="font-mono" fill="#64748B">0</text>

              {/* Pairwise overlaps = +1 */}
              <text x={190} y={76} textAnchor="middle" fontSize="11.5" fontWeight="700" className="font-mono" fill="#0F172A">+1</text>
              <text x={156} y={136} textAnchor="middle" fontSize="11.5" fontWeight="700" className="font-mono" fill="#0F172A">+1</text>
              <text x={224} y={136} textAnchor="middle" fontSize="11.5" fontWeight="700" className="font-mono" fill="#0F172A">+1</text>

              {/* Center triple intersection = -1 */}
              <circle cx={190} cy={113} r={16} fill="#FEE2E2" stroke="#DC2626" strokeWidth="1.6" />
              <text x={190} y={117} textAnchor="middle" fontSize="12" fontWeight="700" className="font-mono" fill="#B91C1C">−1</text>
            </svg>
          </div>
          <div className="lg:col-span-5 rounded-md border border-slate-200 bg-white p-3.5 space-y-2 text-xs text-slate-700 leading-relaxed">
            <div className="font-semibold text-slate-900">三元异或门为什么中心是 −1？</div>
            <p>
              1. 任意知道两个就能推出第三个，所以 3 个最外侧独有区全是 <span className="font-mono font-semibold">0</span>。
            </p>
            <p>
              2. 两两之间其实是独立的，比如 <span className="font-mono">I(X₁;X₂) = 0</span>；但只要告诉你 <span className="font-mono">X₃</span>，看到 <span className="font-mono">X₂</span> 就能 100% 推出 <span className="font-mono">X₁</span>，于是 <span className="font-mono">I(X₁;X₂|X₃) = +1</span>。
            </p>
            <p>
              3. 所以中心交互信息 <span className="font-mono font-semibold text-rose-700">I(X₁;X₂;X₃) = 0 − 1 = −1</span>！记住结论：<strong>二元互信息永远 ≥ 0，三元及以上中心交集可以为负。</strong>
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * 2. Interactive Step-by-Step Huffman Tree Builder
 */
const HUFFMAN_PRESETS: { name: string; items: { label: string; prob: number }[] }[] = [
  {
    name: '经典 4 符号 (0.4, 0.3, 0.2, 0.1)',
    items: [
      { label: 'A', prob: 0.4 },
      { label: 'B', prob: 0.3 },
      { label: 'C', prob: 0.2 },
      { label: 'D', prob: 0.1 },
    ],
  },
  {
    name: '零冗余分布 (0.5, 0.25, 0.125, 0.125)',
    items: [
      { label: 'A', prob: 0.5 },
      { label: 'B', prob: 0.25 },
      { label: 'C', prob: 0.125 },
      { label: 'D', prob: 0.125 },
    ],
  },
  {
    name: '偏斜 5 符号 (0.45, 0.2, 0.15, 0.12, 0.08)',
    items: [
      { label: 'A', prob: 0.45 },
      { label: 'B', prob: 0.2 },
      { label: 'C', prob: 0.15 },
      { label: 'D', prob: 0.12 },
      { label: 'E', prob: 0.08 },
    ],
  },
];

interface PositionedTreeNode {
  node: HuffmanNode;
  x: number;
  y: number;
  edgeBit?: '0' | '1';
  parentX?: number;
  parentY?: number;
}

function layoutForest(forest: HuffmanNode[], width: number, topY: number, levelGap: number): PositionedTreeNode[] {
  const countLeaves = (n: HuffmanNode): number =>
    !n.left && !n.right ? 1 : countLeaves(n.left!) + countLeaves(n.right!);

  const totalLeaves = forest.reduce((s, root) => s + countLeaves(root), 0) || 1;
  const padX = 36;
  const usableW = width - padX * 2;
  const result: PositionedTreeNode[] = [];
  let cursor = 0;

  const place = (
    node: HuffmanNode,
    depth: number,
    edgeBit?: '0' | '1',
    parentPos?: { x: number; y: number },
  ): { x: number; y: number } => {
    const y = topY + depth * levelGap;
    if (!node.left && !node.right) {
      const x = padX + ((cursor + 0.5) / totalLeaves) * usableW;
      cursor += 1;
      result.push({
        node,
        x,
        y,
        edgeBit,
        parentX: parentPos?.x,
        parentY: parentPos?.y,
      });
      return { x, y };
    }
    const leftPos = place(node.left!, depth + 1, '0');
    const rightPos = place(node.right!, depth + 1, '1');
    const x = (leftPos.x + rightPos.x) / 2;
    // Patch parent coords on immediate children
    for (const item of result) {
      if (item.node === node.left || item.node === node.right) {
        item.parentX = x;
        item.parentY = y;
      }
    }
    result.push({
      node,
      x,
      y,
      edgeBit,
      parentX: parentPos?.x,
      parentY: parentPos?.y,
    });
    return { x, y };
  };

  for (const root of forest) {
    place(root, 0);
  }
  return result;
}

export const HuffmanTreeWidget: React.FC = () => {
  const [presetIdx, setPresetIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);

  const preset = HUFFMAN_PRESETS[presetIdx];
  const walkthrough = useMemo(() => buildHuffmanWalkthrough(preset.items), [preset]);
  const safeStep = Math.min(stepIdx, walkthrough.steps.length - 1);
  const snapshot = walkthrough.steps[safeStep];

  const nodes = useMemo(() => layoutForest(snapshot.forest, 440, 30, 50), [snapshot]);
  const isComplete = safeStep === walkthrough.steps.length - 1;

  const handlePresetChange = (idx: number) => {
    setPresetIdx(idx);
    setStepIdx(0);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {HUFFMAN_PRESETS.map((p, idx) => (
            <button
              key={p.name}
              type="button"
              onClick={() => handlePresetChange(idx)}
              className={`rounded border px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                presetIdx === idx
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {p.name}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={safeStep === 0}
            onClick={() => setStepIdx((s) => Math.max(0, s - 1))}
            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            上一步
          </button>
          <button
            type="button"
            disabled={isComplete}
            onClick={() => setStepIdx((s) => Math.min(walkthrough.steps.length - 1, s + 1))}
            className="inline-flex items-center gap-1 rounded bg-sky-700 px-3 py-1 text-xs font-semibold text-white hover:bg-sky-800 disabled:opacity-40 cursor-pointer"
          >
            下一步合并
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setStepIdx(0)}
            aria-label="重置建树步骤"
            className="rounded border border-slate-200 bg-white p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="rounded-md border border-sky-200/80 bg-sky-50/50 px-3 py-2 text-xs text-slate-800">
        <span className="font-mono font-semibold text-sky-800 mr-2">
          步骤 {safeStep} / {walkthrough.steps.length - 1}
        </span>
        {snapshot.description}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-7">
          <svg viewBox="0 0 440 240" className="w-full h-auto rounded border border-slate-200 bg-white">
            {/* Edges */}
            {nodes.map((item) =>
              item.parentX !== undefined && item.parentY !== undefined ? (
                <g key={`edge-${item.node.id}`}>
                  <line
                    x1={item.parentX}
                    y1={item.parentY + 14}
                    x2={item.x}
                    y2={item.y - 14}
                    stroke="#94A3B8"
                    strokeWidth="1.6"
                  />
                  <text
                    x={(item.parentX + item.x) / 2 + (item.edgeBit === '0' ? -8 : 8)}
                    y={(item.parentY + item.y) / 2 + 2}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="700"
                    className="font-mono"
                    fill={item.edgeBit === '0' ? '#0284C7' : '#059669'}
                  >
                    {item.edgeBit}
                  </text>
                </g>
              ) : null,
            )}

            {/* Nodes */}
            {nodes.map((item) => {
              const isLeaf = !item.node.left && !item.node.right;
              const isNew = item.node.id === snapshot.newNodeId;
              return (
                <g key={item.node.id}>
                  <rect
                    x={item.x - 24}
                    y={item.y - 14}
                    width={48}
                    height={28}
                    rx={isLeaf ? 6 : 14}
                    fill={isNew ? '#E0F2FE' : isLeaf ? '#F8FAFC' : '#FFFFFF'}
                    stroke={isNew ? '#0284C7' : isLeaf ? '#0F172A' : '#94A3B8'}
                    strokeWidth={isNew ? 2 : 1.4}
                  />
                  <text
                    x={item.x}
                    y={item.y - 2}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="700"
                    fill="#0F172A"
                  >
                    {isLeaf ? item.node.label : '合并'}
                  </text>
                  <text
                    x={item.x}
                    y={item.y + 10}
                    textAnchor="middle"
                    fontSize="9"
                    className="font-mono"
                    fill="#475569"
                  >
                    {item.node.prob.toFixed(2)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="lg:col-span-5 rounded-md border border-slate-200 bg-white p-3 space-y-2.5 text-xs">
          <div className="font-semibold text-slate-900">
            {isComplete ? '建树完成 · 最终最优前缀码表' : '全部合并完成后将得到以下最优码表'}
          </div>
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                <th className="py-1 font-medium">符号</th>
                <th className="py-1 font-medium">概率</th>
                <th className="py-1 font-medium">码字</th>
                <th className="py-1 font-medium text-right">码长</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              {walkthrough.codes.map((c) => (
                <tr key={c.symbol}>
                  <td className="py-1 font-sans font-semibold text-slate-900">{c.symbol}</td>
                  <td className="py-1 text-slate-600">{c.prob.toFixed(3)}</td>
                  <td className="py-1 text-sky-700 font-semibold">{c.code}</td>
                  <td className="py-1 text-right text-slate-700">{c.length} bit</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="border-t border-slate-200 pt-2 grid grid-cols-2 gap-2 font-mono tabular-nums text-[11px]">
            <div>
              <div className="font-sans text-slate-500">平均码长 L</div>
              <div className="text-sm font-bold text-slate-900">{walkthrough.expectedLength.toFixed(3)} bit</div>
            </div>
            <div>
              <div className="font-sans text-slate-500">香农熵下界 H(X)</div>
              <div className="text-sm font-bold text-emerald-700">{walkthrough.entropy.toFixed(3)} bit</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * 3. Interactive Fourier Waveform Decomposition & Two-Sided Spectrum Visualizer
 */
export const FourierSynthWidget: React.FC = () => {
  const [a0, setA0] = useState(0.5);
  const [a1, setA1] = useState(2.0);
  const [a2, setA2] = useState(1.0);
  const [a3, setA3] = useState(0.0);

  const timePath = useMemo(() => {
    const pts: string[] = [];
    const w = 240;
    const h = 150;
    const midY = h / 2;
    const scaleY = 14;
    for (let i = 0; i <= 120; i++) {
      const t = (i / 120) * 2; // 2 seconds
      const yVal =
        a0 +
        a1 * Math.cos(2 * Math.PI * 1 * t) +
        a2 * Math.cos(2 * Math.PI * 2 * t) +
        a3 * Math.cos(2 * Math.PI * 3 * t);
      const x = 18 + (i / 120) * (w - 28);
      const y = Math.max(12, Math.min(h - 12, midY - yVal * scaleY));
      pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [a0, a1, a2, a3]);

  // Two-sided Fourier series coefficients |c_n|
  const spectrum = [
    { n: -3, amp: Math.abs(a3) / 2 },
    { n: -2, amp: Math.abs(a2) / 2 },
    { n: -1, amp: Math.abs(a1) / 2 },
    { n: 0, amp: Math.abs(a0) },
    { n: 1, amp: Math.abs(a1) / 2 },
    { n: 2, amp: Math.abs(a2) / 2 },
    { n: 3, amp: Math.abs(a3) / 2 },
  ];

  const avgPower = spectrum.reduce((sum, s) => sum + s.amp * s.amp, 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Time-domain waveform */}
        <div className="rounded border border-slate-200 bg-white p-3">
          <div className="text-xs font-semibold text-slate-800 mb-1.5">时域合成波形 x(t)（一眼看像一团复杂波）</div>
          <svg viewBox="0 0 250 155" className="w-full h-auto">
            <line x1={18} y1={75} x2={240} y2={75} stroke="#CBD5E1" strokeDasharray="3 3" />
            <path d={timePath} fill="none" stroke="#0284C7" strokeWidth="2.2" />
            <text x={236} y={146} textAnchor="end" fontSize="9.5" fill="#64748B">时间 t (2 个周期)</text>
          </svg>
        </div>

        {/* Two-sided spectrum */}
        <div className="rounded border border-slate-200 bg-white p-3">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold text-slate-800">双边幅度谱 |cₙ|（换到频域瞬间变干净竖线！）</span>
            <span className="font-mono tabular-nums text-emerald-700">平均功率 = {avgPower.toFixed(2)}</span>
          </div>
          <svg viewBox="0 0 250 155" className="w-full h-auto">
            <line x1={16} y1={126} x2={236} y2={126} stroke="#94A3B8" strokeWidth="1.2" />
            <line x1={126} y1={16} x2={126} y2={126} stroke="#E2E8F0" strokeDasharray="3 3" />
            {spectrum.map((item) => {
              const x = 126 + item.n * 30;
              const barH = Math.min(96, item.amp * 46);
              const yTop = 126 - barH;
              return (
                <g key={item.n}>
                  <line
                    x1={x}
                    y1={126}
                    x2={x}
                    y2={yTop}
                    stroke={item.n === 0 ? '#0F172A' : '#059669'}
                    strokeWidth={item.amp > 0.01 ? 2.6 : 1}
                  />
                  {item.amp > 0.01 && (
                    <>
                      <circle cx={x} cy={yTop} r={3.5} fill={item.n === 0 ? '#0F172A' : '#059669'} />
                      <text x={x} y={yTop - 6} textAnchor="middle" fontSize="9" className="font-mono" fill="#334155">
                        {item.amp.toFixed(1)}
                      </text>
                    </>
                  )}
                  <text x={x} y={142} textAnchor="middle" fontSize="9.5" className="font-mono" fill="#64748B">
                    {item.n > 0 ? `+${item.n}f₀` : item.n === 0 ? '0' : `${item.n}f₀`}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-md border border-slate-200 bg-white p-3 text-xs">
        {[
          { id: 'f-a0', label: '直流偏置 A₀', val: a0, set: setA0, min: 0, max: 2 },
          { id: 'f-a1', label: '基频 A₁ (1f₀)', val: a1, set: setA1, min: 0, max: 3 },
          { id: 'f-a2', label: '二倍频 A₂ (2f₀)', val: a2, set: setA2, min: 0, max: 3 },
          { id: 'f-a3', label: '三倍频 A₃ (3f₀)', val: a3, set: setA3, min: 0, max: 3 },
        ].map((ctrl) => (
          <div key={ctrl.id}>
            <label htmlFor={ctrl.id} className="flex justify-between text-slate-700 font-medium mb-1">
              <span>{ctrl.label}</span>
              <span className="font-mono tabular-nums text-sky-700">{ctrl.val.toFixed(1)}</span>
            </label>
            <input
              id={ctrl.id}
              type="range"
              min={ctrl.min}
              max={ctrl.max}
              step={0.2}
              value={ctrl.val}
              onChange={(e) => ctrl.set(Number(e.target.value))}
              className="w-full accent-sky-700 cursor-pointer"
            />
          </div>
        ))}
      </div>
    </div>
  );
};

/**
 * 4. Interactive 1-Step Kalman Filter Predict-Observe-Fuse Gaussian Bell Diagram
 */
export const KalmanLoopWidget: React.FC = () => {
  const [muPrior, setMuPrior] = useState(10.0);
  const [varPrior, setVarPrior] = useState(1.0);
  const [zMeas, setZMeas] = useState(12.4);
  const [varMeas, setVarMeas] = useState(2.2);

  const fusion = useMemo(
    () => computeGaussianFusion({ muPrior, varPrior, zMeas, varMeas }),
    [muPrior, varPrior, zMeas, varMeas],
  );

  const width = 420;
  const height = 195;
  const padL = 28;
  const padR = 20;
  const padT = 18;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const xMin = 6;
  const xMax = 16;

  const toX = (val: number) => padL + ((val - xMin) / (xMax - xMin)) * plotW;

  const { priorPath, measPath, postPath } = useMemo(() => {
    const pdf = (x: number, mu: number, v: number) =>
      (1 / Math.sqrt(2 * Math.PI * v)) * Math.exp(-((x - mu) ** 2) / (2 * v));

    const maxPeak = Math.max(
      pdf(muPrior, muPrior, varPrior),
      pdf(zMeas, zMeas, varMeas),
      pdf(fusion.muPost, fusion.muPost, fusion.varPost),
      0.5,
    );

    const buildCurve = (mu: number, v: number) => {
      const pts: string[] = [];
      for (let i = 0; i <= 100; i++) {
        const xVal = xMin + (i / 100) * (xMax - xMin);
        const yVal = pdf(xVal, mu, v);
        const px = toX(xVal);
        const py = padT + (1 - yVal / (maxPeak * 1.12)) * plotH;
        pts.push(`${i === 0 ? 'M' : 'L'}${px.toFixed(1)},${py.toFixed(1)}`);
      }
      return pts.join(' ');
    };

    return {
      priorPath: buildCurve(muPrior, varPrior),
      measPath: buildCurve(zMeas, varMeas),
      postPath: buildCurve(fusion.muPost, fusion.varPost),
    };
  }, [muPrior, varPrior, zMeas, varMeas, fusion]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
      <div className="lg:col-span-7">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto rounded border border-slate-200 bg-white">
          <line x1={padL} y1={padT + plotH} x2={width - padR} y2={padT + plotH} stroke="#CBD5E1" />
          {[6, 8, 10, 12, 14, 16].map((tick) => (
            <g key={tick}>
              <line x1={toX(tick)} y1={padT} x2={toX(tick)} y2={padT + plotH} stroke="#F1F5F9" />
              <text x={toX(tick)} y={height - 10} textAnchor="middle" fontSize="10" className="font-mono" fill="#64748B">
                {tick}m
              </text>
            </g>
          ))}

          {/* Prior prediction bell */}
          <path d={priorPath} fill="none" stroke="#0284C7" strokeWidth="2" strokeDasharray="5 3" />
          {/* Measurement bell */}
          <path d={measPath} fill="none" stroke="#D97706" strokeWidth="2" strokeDasharray="3 3" />
          {/* Fused Posterior bell (taller & narrower!) */}
          <path d={postPath} fill="none" stroke="#059669" strokeWidth="2.8" />

          {/* Mean markers */}
          <line x1={toX(fusion.muPost)} y1={padT} x2={toX(fusion.muPost)} y2={padT + plotH} stroke="#059669" strokeOpacity={0.35} />
        </svg>

        <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-sky-600 inline-block" />
            预测先验 ({muPrior.toFixed(1)}m, P⁻={varPrior.toFixed(2)})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t-2 border-dotted border-amber-600 inline-block" />
            GPS 观测 ({zMeas.toFixed(1)}m, R={varMeas.toFixed(2)})
          </span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-800">
            <span className="h-0.5 w-4 bg-emerald-600 inline-block" />
            卡尔曼融合后验 ({fusion.muPost.toFixed(2)}m, P={fusion.varPost.toFixed(2)})
          </span>
        </div>
      </div>

      <div className="lg:col-span-5 space-y-3 text-xs">
        <div className="rounded-md border border-emerald-200 bg-emerald-50/60 p-3 space-y-1">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-emerald-950">当前卡尔曼增益 K</span>
            <span className="font-mono tabular-nums text-sm font-bold text-emerald-800">
              {(fusion.kalmanGain * 100).toFixed(0)}% 信传感器
            </span>
          </div>
          <p className="text-emerald-900/90 leading-relaxed">
            融合后的绿峰永远比蓝峰（P⁻={varPrior.toFixed(2)}）和黄峰（R={varMeas.toFixed(2)}）都更窄、更准（P={fusion.varPost.toFixed(2)}）！
          </p>
        </div>

        <div className="space-y-2.5 rounded-md border border-slate-200 bg-white p-3">
          <div>
            <label htmlFor="kf-prior-var" className="flex justify-between font-medium text-slate-700 mb-0.5">
              <span>物理预测不确定方差 P⁻</span>
              <span className="font-mono tabular-nums text-sky-700">{varPrior.toFixed(2)}</span>
            </label>
            <input
              id="kf-prior-var"
              type="range"
              min={0.2}
              max={4.0}
              step={0.1}
              value={varPrior}
              onChange={(e) => setVarPrior(Number(e.target.value))}
              className="w-full accent-sky-700 cursor-pointer"
            />
          </div>

          <div>
            <label htmlFor="kf-meas-var" className="flex justify-between font-medium text-slate-700 mb-0.5">
              <span>传感器观测抖动方差 R</span>
              <span className="font-mono tabular-nums text-amber-700">{varMeas.toFixed(2)}</span>
            </label>
            <input
              id="kf-meas-var"
              type="range"
              min={0.2}
              max={4.0}
              step={0.1}
              value={varMeas}
              onChange={(e) => setVarMeas(Number(e.target.value))}
              className="w-full accent-amber-600 cursor-pointer"
            />
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <div>
              <label htmlFor="kf-prior-mu" className="flex justify-between text-[11px] text-slate-600 mb-0.5">
                <span>预测位置</span>
                <span className="font-mono">{muPrior.toFixed(1)}m</span>
              </label>
              <input
                id="kf-prior-mu"
                type="range"
                min={8}
                max={13}
                step={0.2}
                value={muPrior}
                onChange={(e) => setMuPrior(Number(e.target.value))}
                className="w-full accent-sky-700 cursor-pointer"
              />
            </div>
            <div>
              <label htmlFor="kf-meas-z" className="flex justify-between text-[11px] text-slate-600 mb-0.5">
                <span>GPS 读数</span>
                <span className="font-mono">{zMeas.toFixed(1)}m</span>
              </label>
              <input
                id="kf-meas-z"
                type="range"
                min={8}
                max={14}
                step={0.2}
                value={zMeas}
                onChange={(e) => setZMeas(Number(e.target.value))}
                className="w-full accent-amber-600 cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
