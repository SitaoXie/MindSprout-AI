import { all, create, type EvalFunction } from 'mathjs';
import type {
  AgentPlotAnnotation,
  AgentPlotPanel,
  AgentPlotPayload,
  AgentPlotPreset,
  AgentPlotReadout,
  AgentPlotSlider,
  AgentPlotTrace,
  AgentPlotTraceType,
} from '../types/agent';

const math = create(all, {});

export const PLOT_TRACE_PALETTE = [
  '#0284c7', // sky-600
  '#d97706', // amber-600
  '#059669', // emerald-600
  '#dc2626', // red-600
  '#7c3aed', // violet-600
  '#0f766e', // teal-700
];

function toRealNumber(val: unknown, part: 'real' | 'imag' | 'abs' | 'arg' = 'real'): number {
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return Number.NaN;
    if (part === 'imag') return 0;
    if (part === 'abs') return Math.abs(val);
    if (part === 'arg') return val < 0 ? Math.PI : 0;
    return val;
  }
  if (typeof val === 'boolean') {
    return val ? 1 : 0;
  }
  if (val && typeof val === 'object') {
    const obj = val as { re?: number; im?: number; isComplex?: boolean };
    if (typeof obj.re === 'number' && typeof obj.im === 'number') {
      if (part === 'real') return Number.isFinite(obj.re) ? obj.re : Number.NaN;
      if (part === 'imag') return Number.isFinite(obj.im) ? obj.im : Number.NaN;
      if (part === 'abs') return Math.hypot(obj.re, obj.im);
      if (part === 'arg') return Math.atan2(obj.im, obj.re);
    }
  }
  const num = Number(val);
  return Number.isFinite(num) ? num : Number.NaN;
}

const DSP_SCOPE_BASE: Record<string, unknown> = {
  pi: Math.PI,
  PI: Math.PI,
  e: Math.E,
  E: Math.E,
  i: math.complex(0, 1),
  j: math.complex(0, 1),
  rect: (x: unknown) => {
    const v = toRealNumber(x, 'real');
    if (!Number.isFinite(v)) return Number.NaN;
    const a = Math.abs(v);
    if (a < 0.5) return 1;
    if (Math.abs(a - 0.5) < 1e-12) return 0.5;
    return 0;
  },
  tri: (x: unknown) => {
    const v = toRealNumber(x, 'real');
    if (!Number.isFinite(v)) return Number.NaN;
    const a = Math.abs(v);
    return a < 1 ? 1 - a : 0;
  },
  sinc: (x: unknown) => {
    const v = toRealNumber(x, 'real');
    if (!Number.isFinite(v)) return Number.NaN;
    if (Math.abs(v) < 1e-10) return 1;
    return Math.sin(Math.PI * v) / (Math.PI * v);
  },
  Sa: (x: unknown) => {
    const v = toRealNumber(x, 'real');
    if (!Number.isFinite(v)) return Number.NaN;
    if (Math.abs(v) < 1e-10) return 1;
    return Math.sin(v) / v;
  },
  u: (x: unknown) => {
    const v = toRealNumber(x, 'real');
    if (!Number.isFinite(v)) return Number.NaN;
    if (v > 0) return 1;
    if (v === 0) return 0.5;
    return 0;
  },
  step: (x: unknown) => {
    const v = toRealNumber(x, 'real');
    if (!Number.isFinite(v)) return Number.NaN;
    if (v > 0) return 1;
    if (v === 0) return 0.5;
    return 0;
  },
  sgn: (x: unknown) => {
    const v = toRealNumber(x, 'real');
    if (!Number.isFinite(v)) return Number.NaN;
    return v > 0 ? 1 : v < 0 ? -1 : 0;
  },
  H2: (pVal: unknown) => {
    const p = toRealNumber(pVal, 'real');
    if (!Number.isFinite(p) || p < 0 || p > 1) return Number.NaN;
    if (p === 0 || p === 1) return 0;
    return -p * Math.log2(p) - (1 - p) * Math.log2(1 - p);
  },
  log2: (x: unknown) => {
    const v = toRealNumber(x, 'real');
    return v > 0 ? Math.log2(v) : Number.NaN;
  },
  ln: (x: unknown) => {
    const v = toRealNumber(x, 'real');
    return v > 0 ? Math.log(v) : Number.NaN;
  },
  db: (x: unknown) => {
    const v = toRealNumber(x, 'abs');
    return v > 1e-12 ? 20 * Math.log10(v) : Number.NaN;
  },
  deg: (x: unknown) => (toRealNumber(x, 'real') * 180) / Math.PI,
  rad: (x: unknown) => (toRealNumber(x, 'real') * Math.PI) / 180,
  clamp: (x: unknown, lo: unknown, hi: unknown) => {
    const v = toRealNumber(x, 'real');
    return Math.min(toRealNumber(hi, 'real'), Math.max(toRealNumber(lo, 'real'), v));
  },
  phase: (z: unknown) => toRealNumber(z, 'arg'),
  angle: (z: unknown) => toRealNumber(z, 'arg'),
};

const compiledCache = new Map<string, EvalFunction | null>();

function sanitizeMathExpression(expr: string): string {
  return expr
    .trim()
    .replace(/\*\*/g, '^')
    .replace(/π/g, 'pi')
    .replace(/δ/g, 'delta')
    .replace(/ω/g, 'omega')
    .replace(/θ/g, 'theta');
}

function getCompiledExpr(expr: string): EvalFunction | null {
  const cleaned = sanitizeMathExpression(expr);
  if (!cleaned) return null;
  if (compiledCache.has(cleaned)) {
    return compiledCache.get(cleaned) ?? null;
  }
  try {
    const compiled = math.compile(cleaned);
    if (compiledCache.size > 256) {
      compiledCache.clear();
    }
    compiledCache.set(cleaned, compiled);
    return compiled;
  } catch {
    compiledCache.set(cleaned, null);
    return null;
  }
}

export function evaluateMathScalar(
  exprOrNumber: number | string | undefined,
  params: Record<string, number> = {},
  part: 'real' | 'imag' | 'abs' | 'arg' = 'real',
): number {
  if (typeof exprOrNumber === 'number') {
    return Number.isFinite(exprOrNumber) ? exprOrNumber : Number.NaN;
  }
  if (typeof exprOrNumber !== 'string') return Number.NaN;
  const trimmed = exprOrNumber.trim();
  if (!trimmed) return Number.NaN;
  const direct = Number(trimmed);
  if (Number.isFinite(direct)) return direct;

  const compiled = getCompiledExpr(trimmed);
  if (!compiled) return Number.NaN;
  try {
    const scope = { ...DSP_SCOPE_BASE, ...params };
    const val = compiled.evaluate(scope);
    return toRealNumber(val, part);
  } catch {
    return Number.NaN;
  }
}

export function evaluateMathCondition(
  expr: string | undefined,
  params: Record<string, number> = {},
): boolean {
  if (!expr || !expr.trim()) return false;
  const compiled = getCompiledExpr(expr);
  if (!compiled) return false;
  try {
    const val = compiled.evaluate({ ...DSP_SCOPE_BASE, ...params });
    if (typeof val === 'boolean') return val;
    return toRealNumber(val, 'real') !== 0;
  } catch {
    return false;
  }
}

export function inferPanelXVar(panel: Pick<AgentPlotPanel, 'xVar' | 'xLabel' | 'traces'>): string {
  if (panel.xVar && /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(panel.xVar.trim())) {
    return panel.xVar.trim();
  }
  const labelLead = (panel.xLabel ?? '').trim().match(/^([a-zA-Z])(?:\b|[\s(_（])/);
  if (labelLead) return labelLead[1];

  const exprs = panel.traces.map((t) => t.expr ?? '').join(' ');
  for (const candidate of ['f', 't', 'w', 'n', 'p', 'x']) {
    if (new RegExp(`\\b${candidate}\\b`).test(exprs)) return candidate;
  }
  return 'x';
}

export function buildPresetPlotPayload(
  preset: AgentPlotPreset,
  overrides?: { title?: string; subtitle?: string; caption?: string },
): AgentPlotPayload {
  const id = `plot-${preset}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  if (preset === 'sampling_aliasing') {
    return {
      id,
      preset,
      title: overrides?.title || 'U08 采样与频谱混叠交互实验',
      subtitle:
        overrides?.subtitle ||
        '拖动采样率 fs 观察周期复制频谱何时重叠：当 fs < 2B 时，相邻副本在 [fs-B, B] 区间发生混叠折叠',
      layout: 'stack',
      sliders: [
        {
          name: 'fs',
          label: '采样率 fs',
          min: 80,
          max: 360,
          step: 5,
          default: 260,
          unit: 'Hz',
        },
        {
          name: 'B',
          label: '信号带宽 B',
          min: 50,
          max: 140,
          step: 5,
          default: 100,
          unit: 'Hz',
        },
      ],
      readouts: [
        { label: '奈奎斯特临界率 2B', expr: '2 * B', unit: 'Hz', precision: 0 },
        {
          label: '采样余量 fs - 2B',
          expr: 'fs - 2 * B',
          unit: 'Hz',
          precision: 0,
          alertWhenExpr: 'fs < 2 * B',
          alertText: '▲ 发生混叠 (fs < 2B)',
          nominalText: '● 无混叠 (fs ≥ 2B)',
        },
      ],
      panels: [
        {
          title: '采样后频谱的周期复制 X_s(f) = fs · Σ X(f - k·fs)',
          xLabel: 'f (Hz)',
          yLabel: '|X_s(f)|',
          xVar: 'f',
          xRange: [-320, 320],
          yRange: [0, 2.05],
          traces: [
            {
              type: 'line',
              label: '合成总谱（叠加后）',
              expr: 'tri(f / B) + tri((f - fs) / B) + tri((f + fs) / B) + tri((f - 2*fs) / B) + tri((f + 2*fs) / B)',
              color: '#dc2626',
            },
            {
              type: 'line',
              label: 'k = 0 基带频谱 X(f)',
              expr: 'tri(f / B)',
              color: '#0284c7',
            },
            {
              type: 'line',
              label: 'k = ±1 复制副本 X(f ∓ fs)',
              expr: 'tri((f - fs) / B) + tri((f + fs) / B)',
              color: '#d97706',
              dashed: true,
            },
          ],
          annotations: [
            {
              type: 'shade',
              xFrom: 'fs - B',
              xTo: 'B',
              label: '正频混叠区',
              color: '#dc2626',
            },
            {
              type: 'shade',
              xFrom: '-B',
              xTo: 'B - fs',
              label: '负频混叠区',
              color: '#dc2626',
            },
            {
              type: 'vline',
              x: 'fs / 2',
              label: 'fs/2',
              color: '#059669',
              dashed: true,
            },
            {
              type: 'vline',
              x: '-fs / 2',
              label: '-fs/2',
              color: '#059669',
              dashed: true,
            },
          ],
        },
      ],
      caption:
        overrides?.caption ||
        '实验提示：将采样率 fs 拖到 200 Hz（2B）以下，观察红色合成总谱在 ±fs/2 附近抬升，低通滤波器已无法无失真恢复原信号。',
    };
  }

  if (preset === 'pulse_sinc_scaling') {
    return {
      id,
      preset,
      title: overrides?.title || 'U08 矩形脉冲与 sinc 频谱尺度性质',
      subtitle:
        overrides?.subtitle ||
        '拖动脉宽 δ，直观感受「时域越窄、频域主瓣越宽」的时频不确定性（尺度变换性质）',
      layout: 'side_by_side',
      sliders: [
        {
          name: 'delta',
          label: '脉冲宽度 δ',
          min: 0.25,
          max: 2.5,
          step: 0.05,
          default: 1.0,
          unit: 's',
        },
      ],
      readouts: [
        { label: '时域宽度 δ', expr: 'delta', unit: 's', precision: 2 },
        { label: '第一零点频率 1/δ', expr: '1 / delta', unit: 'Hz', precision: 2 },
        { label: '主瓣全宽 2/δ', expr: '2 / delta', unit: 'Hz', precision: 2 },
      ],
      panels: [
        {
          title: '时域信号 x(t) = rect(t / δ)',
          xLabel: 't (s)',
          yLabel: 'x(t)',
          xVar: 't',
          xRange: [-2.0, 2.0],
          yRange: [-0.15, 1.3],
          traces: [
            {
              type: 'line',
              label: 'rect(t/δ)',
              expr: 'rect(t / delta)',
              color: '#0284c7',
            },
          ],
          annotations: [
            {
              type: 'shade',
              xFrom: '-delta / 2',
              xTo: 'delta / 2',
              label: '脉宽 δ',
              color: '#0284c7',
            },
          ],
        },
        {
          title: '频域 X(f) = δ · sinc(f·δ)',
          xLabel: 'f (Hz)',
          yLabel: 'X(f)',
          xVar: 'f',
          xRange: [-6, 6],
          yRange: [-0.65, 2.7],
          traces: [
            {
              type: 'line',
              label: 'X(f) = δ·sinc(fδ)',
              expr: 'delta * sinc(f * delta)',
              color: '#059669',
            },
            {
              type: 'line',
              label: '|X(f)| 幅度包络',
              expr: 'abs(delta * sinc(f * delta))',
              color: '#d97706',
              dashed: true,
            },
          ],
          annotations: [
            {
              type: 'shade',
              xFrom: '-1 / delta',
              xTo: '1 / delta',
              label: '主瓣 [-1/δ, 1/δ]',
              color: '#059669',
            },
            {
              type: 'vline',
              x: '1 / delta',
              label: '1/δ',
              color: '#059669',
              dashed: true,
            },
          ],
        },
      ],
      caption:
        overrides?.caption ||
        '结论：脉宽 δ 缩小为原来一半时，频谱主瓣零点 ±1/δ 扩大为 2 倍，峰值高度 δ 降为一半（总面积保持不变）。',
    };
  }

  // rotating_phasors
  return {
    id,
    preset: 'rotating_phasors',
    title: overrides?.title || '欧拉公式与反向旋转指针合成余弦',
    subtitle:
      overrides?.subtitle ||
      'A·cos(ωt) = (A/2)·e^(+jωt) + (A/2)·e^(-jωt)：两根等长反向旋转指针的虚部精确抵消，实部相加构成纯实数余弦波',
    layout: 'side_by_side',
    sliders: [
      {
        name: 'omega',
        label: '角频率 ω',
        min: 0.5,
        max: 4.0,
        step: 0.25,
        default: 1.5,
        unit: 'rad/s',
      },
      {
        name: 'A',
        label: '振幅 A',
        min: 0.5,
        max: 2.0,
        step: 0.1,
        default: 1.0,
        unit: '',
      },
    ],
    readouts: [
      { label: '正频率指针模长', expr: 'A / 2', precision: 2 },
      { label: '周期 T = 2π/ω', expr: '2 * pi / omega', unit: 's', precision: 2 },
    ],
    panels: [
      {
        title: '时域合成波形 x(t) = A·cos(ωt)',
        xLabel: 't (s)',
        yLabel: 'x(t)',
        xVar: 't',
        xRange: [0, 6.283],
        yRange: [-2.2, 2.2],
        traces: [
          {
            type: 'line',
            label: 'A·cos(ωt)',
            expr: 'A * cos(omega * t)',
            color: '#059669',
          },
        ],
      },
    ],
    caption:
      overrides?.caption ||
      '这正是 cos(2πf₀t) 的傅里叶变换在 +f₀ 与 -f₀ 处各有一根权重 1/2 冲激谱线的几何来源。',
  };
}

function parsePointsArray(raw: unknown): [number, number][] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const pts: [number, number][] = [];
  for (const item of raw) {
    if (Array.isArray(item) && item.length >= 2) {
      const x = Number(item[0]);
      const y = Number(item[1]);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        pts.push([x, y]);
      }
    } else if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>;
      const x = Number(obj.x ?? obj.f ?? obj.t ?? obj.n);
      const y = Number(obj.y ?? obj.val ?? obj.weight ?? obj.value);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        pts.push([x, y]);
      }
    }
  }
  return pts.length > 0 ? pts : undefined;
}

function normalizeTrace(raw: unknown, idx: number): AgentPlotTrace | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const rawType = String(obj.type ?? 'line').trim().toLowerCase();
  const type: AgentPlotTraceType =
    rawType === 'stem' || rawType === 'discrete'
      ? 'stem'
      : rawType === 'impulse' || rawType === 'delta' || rawType === 'dirac'
        ? 'impulse'
        : 'line';

  const expr = typeof obj.expr === 'string' && obj.expr.trim() ? obj.expr.trim() : undefined;
  const points = parsePointsArray(obj.points);
  const xSamples = Array.isArray(obj.xSamples)
    ? obj.xSamples.map(Number).filter(Number.isFinite)
    : undefined;
  const pointLabels = Array.isArray(obj.pointLabels)
    ? obj.pointLabels.map((s) => String(s ?? '').trim())
    : undefined;

  if (!expr && !points) return null;

  const rawPart = String(obj.part ?? 'real').trim().toLowerCase();
  const part =
    rawPart === 'imag' || rawPart === 'abs' || rawPart === 'arg' ? rawPart : 'real';

  return {
    type,
    label: typeof obj.label === 'string' && obj.label.trim() ? obj.label.trim() : undefined,
    expr,
    points,
    pointLabels,
    xSamples: xSamples && xSamples.length > 0 ? xSamples : undefined,
    color:
      typeof obj.color === 'string' && obj.color.trim()
        ? obj.color.trim()
        : PLOT_TRACE_PALETTE[idx % PLOT_TRACE_PALETTE.length],
    dashed: Boolean(obj.dashed),
    part,
  };
}

function normalizeAnnotation(raw: unknown): AgentPlotAnnotation | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const rawType = String(obj.type ?? '').trim().toLowerCase();
  if (
    rawType !== 'arrow' &&
    rawType !== 'shade' &&
    rawType !== 'vline' &&
    rawType !== 'hline' &&
    rawType !== 'point' &&
    rawType !== 'text'
  ) {
    return null;
  }

  const parsePair = (val: unknown): [number | string, number | string] | undefined => {
    if (!Array.isArray(val) || val.length < 2) return undefined;
    const a = typeof val[0] === 'number' || typeof val[0] === 'string' ? val[0] : Number(val[0]);
    const b = typeof val[1] === 'number' || typeof val[1] === 'string' ? val[1] : Number(val[1]);
    return [a, b];
  };

  const toNumOrStr = (val: unknown): number | string | undefined => {
    if (typeof val === 'number' && Number.isFinite(val)) return val;
    if (typeof val === 'string' && val.trim()) return val.trim();
    return undefined;
  };

  return {
    type: rawType,
    from: parsePair(obj.from),
    to: parsePair(obj.to),
    xFrom: toNumOrStr(obj.xFrom ?? obj.fromX),
    xTo: toNumOrStr(obj.xTo ?? obj.toX),
    x: toNumOrStr(obj.x),
    y: toNumOrStr(obj.y),
    text: typeof obj.text === 'string' ? obj.text.trim() : undefined,
    label: typeof obj.label === 'string' ? obj.label.trim() : undefined,
    color: typeof obj.color === 'string' && obj.color.trim() ? obj.color.trim() : undefined,
    dashed: obj.dashed === undefined ? undefined : Boolean(obj.dashed),
  };
}

function normalizeSlider(raw: unknown): AgentPlotSlider | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const name = String(obj.name ?? '').trim();
  if (!name || !/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name)) return null;
  const min = Number(obj.min ?? 0);
  const max = Number(obj.max ?? 10);
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return null;
  const rawStep = Number(obj.step);
  const step = Number.isFinite(rawStep) && rawStep > 0 ? rawStep : Number(((max - min) / 40).toPrecision(2));
  const rawDefault = Number(obj.default ?? obj.value ?? (min + max) / 2);
  const def = Number.isFinite(rawDefault) ? Math.min(max, Math.max(min, rawDefault)) : (min + max) / 2;

  return {
    name,
    label: typeof obj.label === 'string' && obj.label.trim() ? obj.label.trim() : name,
    min,
    max,
    step,
    default: def,
    unit: typeof obj.unit === 'string' && obj.unit.trim() ? obj.unit.trim() : undefined,
  };
}

function normalizeReadout(raw: unknown): AgentPlotReadout | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const label = String(obj.label ?? '').trim();
  const expr = String(obj.expr ?? '').trim();
  if (!label || !expr) return null;
  return {
    label,
    expr,
    unit: typeof obj.unit === 'string' && obj.unit.trim() ? obj.unit.trim() : undefined,
    precision: Number.isFinite(Number(obj.precision)) ? Math.max(0, Math.min(6, Math.round(Number(obj.precision)))) : 2,
    alertWhenExpr: typeof obj.alertWhenExpr === 'string' && obj.alertWhenExpr.trim() ? obj.alertWhenExpr.trim() : undefined,
    alertText: typeof obj.alertText === 'string' && obj.alertText.trim() ? obj.alertText.trim() : undefined,
    nominalText: typeof obj.nominalText === 'string' && obj.nominalText.trim() ? obj.nominalText.trim() : undefined,
  };
}

function normalizePanel(raw: unknown): AgentPlotPanel | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const traces = Array.isArray(obj.traces)
    ? obj.traces.map((t, i) => normalizeTrace(t, i)).filter((t): t is AgentPlotTrace => Boolean(t))
    : [];
  if (traces.length === 0) return null;

  let xRange: [number, number] = [-10, 10];
  if (Array.isArray(obj.xRange) && obj.xRange.length >= 2) {
    const x0 = Number(obj.xRange[0]);
    const x1 = Number(obj.xRange[1]);
    if (Number.isFinite(x0) && Number.isFinite(x1) && x1 > x0) {
      xRange = [x0, x1];
    }
  } else {
    // Infer xRange from explicit points if available
    const allX = traces.flatMap((t) => (t.points ?? []).map((p) => p[0]));
    if (allX.length > 0) {
      const minX = Math.min(...allX);
      const maxX = Math.max(...allX);
      const pad = Math.max(1, (maxX - minX) * 0.15);
      xRange = [minX - pad, maxX + pad];
    }
  }

  let yRange: [number, number] | undefined;
  if (Array.isArray(obj.yRange) && obj.yRange.length >= 2) {
    const y0 = Number(obj.yRange[0]);
    const y1 = Number(obj.yRange[1]);
    if (Number.isFinite(y0) && Number.isFinite(y1) && y1 > y0) {
      yRange = [y0, y1];
    }
  }

  const annotations = Array.isArray(obj.annotations)
    ? obj.annotations
        .map(normalizeAnnotation)
        .filter((a): a is AgentPlotAnnotation => Boolean(a))
    : undefined;

  return {
    title: typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : undefined,
    xLabel: typeof obj.xLabel === 'string' && obj.xLabel.trim() ? obj.xLabel.trim() : 'x',
    yLabel: typeof obj.yLabel === 'string' && obj.yLabel.trim() ? obj.yLabel.trim() : 'y',
    xVar: typeof obj.xVar === 'string' && obj.xVar.trim() ? obj.xVar.trim() : undefined,
    xRange,
    yRange,
    traces,
    annotations: annotations && annotations.length > 0 ? annotations : undefined,
    samples: Number.isFinite(Number(obj.samples))
      ? Math.max(60, Math.min(600, Math.round(Number(obj.samples))))
      : undefined,
  };
}

/**
 * Validates and normalizes JSON arguments from `render_plot` or `interactive_widget`.
 */
export function normalizePlotPayload(args: Record<string, unknown>): AgentPlotPayload | null {
  const rawPreset = String(args.preset ?? '').trim().toLowerCase();
  if (
    rawPreset === 'sampling_aliasing' ||
    rawPreset === 'pulse_sinc_scaling' ||
    rawPreset === 'rotating_phasors'
  ) {
    return buildPresetPlotPayload(rawPreset, {
      title: typeof args.title === 'string' ? args.title.trim() : undefined,
      subtitle: typeof args.subtitle === 'string' ? args.subtitle.trim() : undefined,
      caption: typeof args.caption === 'string' ? args.caption.trim() : undefined,
    });
  }

  // Support shorthand single-panel arguments when the model omits `panels` wrapper
  const rawPanels = Array.isArray(args.panels)
    ? args.panels
    : Array.isArray(args.traces)
      ? [args]
      : [];

  const panels = rawPanels
    .map(normalizePanel)
    .filter((p): p is AgentPlotPanel => Boolean(p));

  if (panels.length === 0) return null;

  const rawLayout = String(args.layout ?? 'stack').trim().toLowerCase();
  const layout: 'stack' | 'side_by_side' =
    rawLayout === 'side_by_side' || rawLayout === 'side-by-side' || rawLayout === 'row'
      ? 'side_by_side'
      : 'stack';

  const sliders = Array.isArray(args.sliders)
    ? args.sliders.map(normalizeSlider).filter((s): s is AgentPlotSlider => Boolean(s))
    : undefined;

  const readouts = Array.isArray(args.readouts)
    ? args.readouts.map(normalizeReadout).filter((r): r is AgentPlotReadout => Boolean(r))
    : undefined;

  return {
    id: `plot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: typeof args.title === 'string' && args.title.trim() ? args.title.trim() : '信号与频谱图示',
    subtitle: typeof args.subtitle === 'string' && args.subtitle.trim() ? args.subtitle.trim() : undefined,
    layout,
    panels,
    sliders: sliders && sliders.length > 0 ? sliders : undefined,
    readouts: readouts && readouts.length > 0 ? readouts : undefined,
    caption: typeof args.caption === 'string' && args.caption.trim() ? args.caption.trim() : undefined,
  };
}

export interface EvaluatedTrace {
  type: AgentPlotTraceType;
  label?: string;
  color: string;
  dashed?: boolean;
  /** For `line` traces: polyline segments separated at NaN / vertical asymptotes. */
  segments: [number, number][][];
  /** For `stem` and `impulse` traces: discrete points. */
  points: { x: number; y: number; pointLabel?: string }[];
}

export interface EvaluatedAnnotation {
  type: AgentPlotAnnotation['type'];
  from?: [number, number];
  to?: [number, number];
  xFrom?: number;
  xTo?: number;
  x?: number;
  y?: number;
  text?: string;
  label?: string;
  color: string;
  dashed?: boolean;
}

export interface EvaluatedPanel {
  title?: string;
  xLabel: string;
  yLabel: string;
  xVar: string;
  xRange: [number, number];
  yRange: [number, number];
  xTicks: number[];
  yTicks: number[];
  traces: EvaluatedTrace[];
  annotations: EvaluatedAnnotation[];
}

export function generateNiceTicks(min: number, max: number, approxCount = 5): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return [0];
  const span = max - min;
  const rawStep = span / Math.max(2, approxCount);
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  let niceNorm = 1;
  if (norm <= 1.2) niceNorm = 1;
  else if (norm <= 2.2) niceNorm = 2;
  else if (norm <= 3.5) niceNorm = 2.5;
  else if (norm <= 6) niceNorm = 5;
  else niceNorm = 10;
  const step = niceNorm * mag;

  const first = Math.ceil(min / step) * step;
  const ticks: number[] = [];
  for (let v = first; v <= max + step * 1e-6; v += step) {
    const rounded = Math.abs(v) < step * 1e-9 ? 0 : Number(v.toPrecision(6));
    ticks.push(rounded);
    if (ticks.length > 16) break;
  }
  return ticks.length > 0 ? ticks : [min, max];
}

export function formatTickValue(v: number): string {
  if (!Number.isFinite(v)) return '';
  if (Math.abs(v) < 1e-9) return '0';
  if (Math.abs(v) >= 1000 || (Math.abs(v) > 0 && Math.abs(v) < 0.01)) {
    return v.toExponential(1);
  }
  return Number(v.toFixed(3)).toString();
}

/**
 * Evaluates a single plot panel for a given slider parameter dictionary.
 */
export function evaluatePlotPanel(
  panel: AgentPlotPanel,
  sliderValues: Record<string, number> = {},
): EvaluatedPanel {
  const xVar = inferPanelXVar(panel);
  const [xMin, xMax] = panel.xRange;
  const sampleCount = panel.samples ?? 280;
  const allFiniteY: number[] = [];

  const evaluatedTraces: EvaluatedTrace[] = panel.traces.map((trace, idx) => {
    const color = trace.color ?? PLOT_TRACE_PALETTE[idx % PLOT_TRACE_PALETTE.length];
    const part = trace.part ?? 'real';

    if (trace.type === 'stem' || trace.type === 'impulse') {
      const pts: { x: number; y: number; pointLabel?: string }[] = [];
      if (trace.points && trace.points.length > 0) {
        trace.points.forEach(([px, py], ptIdx) => {
          if (Number.isFinite(px) && Number.isFinite(py)) {
            pts.push({ x: px, y: py, pointLabel: trace.pointLabels?.[ptIdx] });
            allFiniteY.push(py);
          }
        });
      } else if (trace.expr) {
        const compiled = getCompiledExpr(trace.expr);
        const xs =
          trace.xSamples ??
          (() => {
            const arr: number[] = [];
            const start = Math.ceil(xMin);
            const end = Math.floor(xMax);
            const step = Math.max(1, Math.ceil((end - start) / 25));
            for (let x = start; x <= end; x += step) arr.push(x);
            return arr;
          })();
        if (compiled) {
          xs.forEach((px, ptIdx) => {
            try {
              const raw = compiled.evaluate({
                ...DSP_SCOPE_BASE,
                ...sliderValues,
                x: px,
                [xVar]: px,
              });
              const py = toRealNumber(raw, part);
              if (Number.isFinite(py)) {
                pts.push({ x: px, y: py, pointLabel: trace.pointLabels?.[ptIdx] });
                allFiniteY.push(py);
              }
            } catch {
              // Skip invalid discrete point
            }
          });
        }
      }
      allFiniteY.push(0);
      return {
        type: trace.type,
        label: trace.label,
        color,
        dashed: trace.dashed,
        segments: [],
        points: pts,
      };
    }

    // Line trace
    const rawPts: ([number, number] | null)[] = [];
    if (trace.points && trace.points.length > 0) {
      for (const [px, py] of trace.points) {
        if (Number.isFinite(px) && Number.isFinite(py)) {
          rawPts.push([px, py]);
          allFiniteY.push(py);
        } else {
          rawPts.push(null);
        }
      }
    } else if (trace.expr) {
      const compiled = getCompiledExpr(trace.expr);
      if (compiled) {
        for (let k = 0; k <= sampleCount; k += 1) {
          const px = xMin + ((xMax - xMin) * k) / sampleCount;
          try {
            const val = compiled.evaluate({
              ...DSP_SCOPE_BASE,
              ...sliderValues,
              x: px,
              [xVar]: px,
            });
            const py = toRealNumber(val, part);
            if (Number.isFinite(py) && Math.abs(py) < 1e6) {
              rawPts.push([px, py]);
              allFiniteY.push(py);
            } else {
              rawPts.push(null);
            }
          } catch {
            rawPts.push(null);
          }
        }
      }
    }

    // Split polyline segments on NaN or extreme phase-wrap / asymptote jumps
    const segments: [number, number][][] = [];
    let current: [number, number][] = [];
    const isPhaseLike =
      part === 'arg' || /arg\(|phase\(|angle\(|atan2\(/i.test(trace.expr ?? '');
    for (const pt of rawPts) {
      if (!pt) {
        if (current.length > 0) {
          segments.push(current);
          current = [];
        }
        continue;
      }
      if (current.length > 0) {
        const prev = current[current.length - 1];
        const dy = Math.abs(pt[1] - prev[1]);
        if ((isPhaseLike && dy > 4.2) || dy > 1e3) {
          segments.push(current);
          current = [pt];
          continue;
        }
      }
      current.push(pt);
    }
    if (current.length > 0) segments.push(current);

    return {
      type: 'line',
      label: trace.label,
      color,
      dashed: trace.dashed,
      segments,
      points: [],
    };
  });

  // Evaluate annotations and include arrow/point y values in auto-range
  const evaluatedAnnotations: EvaluatedAnnotation[] = [];
  for (const ann of panel.annotations ?? []) {
    const color = ann.color ?? '#0284c7';
    if (ann.type === 'shade') {
      const xFrom = evaluateMathScalar(ann.xFrom, sliderValues);
      const xTo = evaluateMathScalar(ann.xTo, sliderValues);
      if (Number.isFinite(xFrom) && Number.isFinite(xTo) && xTo > xFrom) {
        evaluatedAnnotations.push({
          type: 'shade',
          xFrom,
          xTo,
          label: ann.label ?? ann.text,
          color,
        });
      }
    } else if (ann.type === 'arrow' && ann.from && ann.to) {
      const fx = evaluateMathScalar(ann.from[0], sliderValues);
      const fy = evaluateMathScalar(ann.from[1], sliderValues);
      const tx = evaluateMathScalar(ann.to[0], sliderValues);
      const ty = evaluateMathScalar(ann.to[1], sliderValues);
      if ([fx, fy, tx, ty].every(Number.isFinite)) {
        allFiniteY.push(fy, ty);
        evaluatedAnnotations.push({
          type: 'arrow',
          from: [fx, fy],
          to: [tx, ty],
          text: ann.text ?? ann.label,
          color,
        });
      }
    } else if (ann.type === 'vline') {
      const x = evaluateMathScalar(ann.x, sliderValues);
      if (Number.isFinite(x)) {
        evaluatedAnnotations.push({
          type: 'vline',
          x,
          label: ann.label ?? ann.text,
          color,
          dashed: ann.dashed ?? true,
        });
      }
    } else if (ann.type === 'hline') {
      const y = evaluateMathScalar(ann.y, sliderValues);
      if (Number.isFinite(y)) {
        allFiniteY.push(y);
        evaluatedAnnotations.push({
          type: 'hline',
          y,
          label: ann.label ?? ann.text,
          color,
          dashed: ann.dashed ?? true,
        });
      }
    } else if (ann.type === 'point' || ann.type === 'text') {
      const x = evaluateMathScalar(ann.x, sliderValues);
      const y = evaluateMathScalar(ann.y, sliderValues);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        allFiniteY.push(y);
        evaluatedAnnotations.push({
          type: ann.type,
          x,
          y,
          text: ann.text ?? ann.label,
          color,
        });
      }
    }
  }

  let yRange: [number, number];
  if (panel.yRange) {
    yRange = panel.yRange;
  } else if (allFiniteY.length > 0) {
    const rawMin = Math.min(...allFiniteY);
    const rawMax = Math.max(...allFiniteY);
    const span = rawMax - rawMin;
    if (span < 1e-6) {
      yRange = [rawMin - 1, rawMax + 1];
    } else {
      const padBottom = rawMin >= 0 ? Math.min(rawMin, span * 0.08) : span * 0.14;
      const padTop = span * 0.18;
      yRange = [rawMin >= 0 && rawMin < span * 0.12 ? 0 : rawMin - padBottom, rawMax + padTop];
    }
  } else {
    yRange = [-1, 1];
  }

  return {
    title: panel.title,
    xLabel: panel.xLabel,
    yLabel: panel.yLabel,
    xVar,
    xRange: [xMin, xMax],
    yRange,
    xTicks: generateNiceTicks(xMin, xMax, 6),
    yTicks: generateNiceTicks(yRange[0], yRange[1], 5),
    traces: evaluatedTraces,
    annotations: evaluatedAnnotations,
  };
}
