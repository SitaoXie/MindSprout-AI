import type { Chapter, Exercise, KnowledgeUnit } from '../types/learning';

export interface ValidationResult {
  valid: boolean;
  chapter?: Chapter;
  errors: string[];
}

/**
 * Validate and normalize a user-imported custom chapter JSON payload.
 * Designed for easy extensibility when adding Lect.09+ (Sampling, Control Theory, Kalman Filter, etc.).
 */
export function validateCustomChapter(raw: unknown, existingCount: number): ValidationResult {
  const errors: string[] = [];
  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['JSON 根节点必须是对象（Chapter 结构）。'] };
  }

  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : `custom-${Date.now()}`;
  const title = typeof obj.title === 'string' ? obj.title.trim() : '';
  const subtitle = typeof obj.subtitle === 'string' ? obj.subtitle.trim() : '自定义扩展章节';
  const code =
    typeof obj.code === 'string' && obj.code.trim()
      ? obj.code.trim()
      : `CH ${String(existingCount + 1).padStart(2, '0')}`;

  if (!title) {
    errors.push('缺少章节标题字段 "title"。');
  }

  if (!Array.isArray(obj.units) || obj.units.length === 0) {
    errors.push('至少需要包含 1 个知识点（"units" 非空数组）。');
  }

  const normalizedUnits: KnowledgeUnit[] = [];
  if (Array.isArray(obj.units)) {
    obj.units.forEach((u, idx) => {
      if (!u || typeof u !== 'object') {
        errors.push(`units[${idx}] 必须是对象。`);
        return;
      }
      const item = u as Record<string, unknown>;
      const uTitle = typeof item.title === 'string' ? item.title.trim() : '';
      const formalContent = typeof item.formalContent === 'string' ? item.formalContent.trim() : '';
      if (!uTitle) errors.push(`units[${idx}] 缺少 title。`);
      if (!formalContent) errors.push(`units[${idx}] 缺少 formalContent（支持 Markdown 与 LaTeX）。`);

      const diffRaw = Number(item.difficulty ?? 2);
      const difficulty: 1 | 2 | 3 = diffRaw <= 1 ? 1 : diffRaw >= 3 ? 3 : 2;

      const rawExample = item.workedExample as Record<string, unknown> | undefined;
      const workedExample =
        rawExample &&
        typeof rawExample === 'object' &&
        typeof rawExample.question === 'string' &&
        Array.isArray(rawExample.steps) &&
        rawExample.steps.length > 0
          ? {
              title: typeof rawExample.title === 'string' ? rawExample.title.trim() : '示范例题',
              question: rawExample.question.trim(),
              steps: rawExample.steps.map(String).filter(Boolean),
              takeaway:
                typeof rawExample.takeaway === 'string'
                  ? rawExample.takeaway.trim()
                  : '先写核心定义，再按条件逐步化简。',
            }
          : undefined;

      const memoryCards = Array.isArray(item.memoryCards)
        ? item.memoryCards
            .filter(
              (c): c is { name: string; formula: string; condition?: string } =>
                Boolean(c && typeof c === 'object' && typeof (c as Record<string, unknown>).name === 'string' && typeof (c as Record<string, unknown>).formula === 'string')
            )
            .map((c) => ({
              name: c.name.trim(),
              formula: c.formula.trim(),
              condition: typeof c.condition === 'string' ? c.condition.trim() : undefined,
            }))
        : undefined;

      normalizedUnits.push({
        id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `${id}-u${idx + 1}`,
        title: uTitle,
        subtitle: typeof item.subtitle === 'string' ? item.subtitle : '扩展知识点',
        difficulty,
        estimatedMinutes: Math.max(3, Number(item.estimatedMinutes ?? 10)),
        oneLiner: typeof item.oneLiner === 'string' && item.oneLiner.trim() ? item.oneLiner.trim() : uTitle,
        intuition:
          typeof item.intuition === 'string' && item.intuition.trim()
            ? item.intuition.trim()
            : '请结合实际物理/信息系统理解本节核心思想。',
        formalContent,
        workedExample,
        memoryCards: memoryCards && memoryCards.length > 0 ? memoryCards : undefined,
        boundaryTraps: Array.isArray(item.boundaryTraps)
          ? item.boundaryTraps.map(String).filter(Boolean)
          : [],
        feynmanPrompt:
          typeof item.feynmanPrompt === 'string' && item.feynmanPrompt.trim()
            ? item.feynmanPrompt.trim()
            : `请用自己的话解释「${uTitle}」的核心思想与适用前提。`,
        feynmanRubric: Array.isArray(item.feynmanRubric)
          ? item.feynmanRubric.map(String).filter(Boolean)
          : ['能清晰说明物理直觉', '能写出核心公式或前提条件'],
        tags: Array.isArray(item.tags) ? item.tags.map(String).filter(Boolean) : [title],
      });
    });
  }

  const normalizedExercises: Exercise[] = [];
  if (Array.isArray(obj.exercises)) {
    obj.exercises.forEach((ex, idx) => {
      if (!ex || typeof ex !== 'object') return;
      const item = ex as Record<string, unknown>;
      const exTitle = typeof item.title === 'string' ? item.title.trim() : `练习 ${idx + 1}`;
      const prompt = typeof item.prompt === 'string' ? item.prompt.trim() : '';
      if (!prompt) {
        errors.push(`exercises[${idx}] 缺少题干 "prompt"。`);
        return;
      }
      const rawType = String(item.type ?? 'calculation');
      const type: Exercise['type'] =
        rawType === 'choice' || rawType === 'multi' || rawType === 'proof' ? rawType : 'calculation';
      const diffRaw = Number(item.difficulty ?? 2);
      const difficulty: 1 | 2 | 3 = diffRaw <= 1 ? 1 : diffRaw >= 3 ? 3 : 2;

      normalizedExercises.push({
        id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `${id}-ex${idx + 1}`,
        chapterId: id,
        unitId:
          typeof item.unitId === 'string' && item.unitId.trim()
            ? item.unitId.trim()
            : normalizedUnits[0]?.id ?? `${id}-u1`,
        type,
        difficulty,
        title: exTitle,
        prompt,
        options: Array.isArray(item.options)
          ? item.options
              .filter((o): o is { id: string; text: string } => Boolean(o && typeof o === 'object'))
              .map((o) => ({ id: String(o.id), text: String(o.text) }))
          : undefined,
        correctOptionIds: Array.isArray(item.correctOptionIds)
          ? item.correctOptionIds.map(String)
          : undefined,
        referenceAnswer:
          typeof item.referenceAnswer === 'string' && item.referenceAnswer.trim()
            ? item.referenceAnswer.trim()
            : '请结合本节定义与定理完成推导。',
        rubricPoints: Array.isArray(item.rubricPoints)
          ? item.rubricPoints.map(String).filter(Boolean)
          : ['核心思路正确', '公式表达规范'],
        hint: typeof item.hint === 'string' ? item.hint : '回顾本节核心公式与边界条件。',
        tags: Array.isArray(item.tags) ? item.tags.map(String).filter(Boolean) : [title],
      });
    });
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const chapter: Chapter = {
    id,
    order: typeof obj.order === 'number' ? obj.order : existingCount + 1,
    moduleId: 'custom',
    moduleTitle: typeof obj.moduleTitle === 'string' && obj.moduleTitle.trim() ? obj.moduleTitle.trim() : '模块四 · 自定义扩展单元',
    code,
    title,
    subtitle,
    prerequisites: Array.isArray(obj.prerequisites) ? obj.prerequisites.map(String) : [],
    slides: Array.isArray(obj.slides)
      ? obj.slides
          .filter((s): s is { label: string; pdfPath: string; pageHint?: string } => Boolean(s && typeof s === 'object'))
          .map((s) => ({ label: String(s.label), pdfPath: String(s.pdfPath), pageHint: s.pageHint }))
      : [],
    units: normalizedUnits,
    exercises: normalizedExercises,
    isCustom: true,
  };

  return { valid: true, chapter, errors: [] };
}

/**
 * Merge built-in curriculum chapters with user-added custom chapters cleanly.
 */
export function mergeCurriculum(builtIn: Chapter[], customChapters: Chapter[]): Chapter[] {
  const byId = new Map<string, Chapter>();
  for (const ch of builtIn) byId.set(ch.id, ch);
  for (const ch of customChapters) byId.set(ch.id, { ...ch, isCustom: true });
  return Array.from(byId.values()).sort((a, b) => a.order - b.order);
}

/**
 * Ready-to-edit JSON template for the user to add Lect.09 (e.g., Sampling Theorem / Kalman Filter).
 */
export function getCustomChapterTemplate(): string {
  const sample = {
    id: 'ch09-sampling-kalman',
    order: 9,
    code: 'U09',
    moduleTitle: '阶段四 · 自定义扩展单元',
    title: '抽样定理与离散傅里叶变换（模板示例）',
    subtitle: 'Nyquist-Shannon 采样定理、混叠效应与 DFT/FFT 核心直觉',
    prerequisites: ['ch08'],
    units: [
      {
        id: 'ch09-u1',
        title: '奈奎斯特-香农采样定理与混叠边界',
        subtitle: '连续信号无失真离散化的临界采样率 $f_s > 2B$',
        difficulty: 2,
        estimatedMinutes: 12,
        oneLiner: '当采样频率满足 $f_s > 2 f_{\\max}$ 时，带限信号可由离散样点通过 $\\text{sinc}$ 插值完全无损重构。',
        intuition: '时域抽样等价于频域周期延拓；若采样不够密，频谱拷贝彼此重叠（混叠），高频信息就会伪装成低频且不可逆。',
        formalContent:
          '设连续信号 $x(t)$ 频带受限于 $|f| \\le B$，以周期 $T_s = 1/f_s$ 均匀采样，若 $f_s > 2B$，则有香农插值重构公式：\n\n$$x(t) = \\sum_{n=-\\infty}^{\\infty} x(nT_s) \\,\\text{sinc}\\!\\left(\\frac{t - nT_s}{T_s}\\right)$$\n\n其中临界频率 $f_N = 2B$ 称为 **Nyquist 率**。',
        workedExample: {
          title: '快速判断采样频率是否混叠及折返频率',
          question: '实信号 $x(t)=\\cos(600\\pi t)$ 以 $f_s = 500\\text{ Hz}$ 采样，是否满足无混叠条件？重构后的表观频率是多少？',
          steps: [
            '由 $\\omega = 2\\pi f_0 = 600\\pi$ 得原始频率 $f_0 = 300\\text{ Hz}$，奈奎斯特率 $f_N = 2 f_0 = 600\\text{ Hz}$。',
            '因 $f_s = 500 < 600\\text{ Hz}$，发生混叠；频谱拷贝搬移至 $|f_0 - f_s| = |300 - 500| = 200\\text{ Hz}$。',
          ],
          takeaway: '先由 $\\omega = 2\\pi f$ 换算真实频率，再检查是否超过折叠频率 $f_s/2$。',
        },
        memoryCards: [
          {
            name: '奈奎斯特无混叠条件',
            formula: '$$f_s > 2 f_{\\max} = 2B$$',
            condition: '严格带限信号；等于 $2B$ 可能采在全零相位',
          },
          {
            name: '理想 $\\text{sinc}$ 重构公式',
            formula: '$$x(t) = \\sum_{n=-\\infty}^{\\infty} x(nT_s)\\,\\text{sinc}\\!\\left(\\frac{t - nT_s}{T_s}\\right)$$',
            condition: '对应频域理想低通滤波器截断',
          },
        ],
        boundaryTraps: [
          '严格带限信号在时域必然无限长；实际工程中必须先过抗混叠低通滤波器。',
          '等于 $2B$ 时在特定相位（如 $\\sin(2\\pi B t)$ 恰好采在零点）会丢失全部信息，因此需严格大于 $2B$。',
        ],
        feynmanPrompt: '请从“时域相乘 ↔ 频域卷积”的角度，向初学者解释为什么采样率低于 $2B$ 会发生混叠且无法事后滤波消除？',
        feynmanRubric: [
          '说明时域冲激串采样对应频域以 $f_s$ 为周期的频谱搬移叠加',
          '说明 $f_s < 2B$ 导致相邻频谱拷贝重叠，破坏原始频谱形状',
        ],
        tags: ['采样定理', '混叠', '信号处理'],
      },
    ],
    exercises: [
      {
        id: 'ch09-ex1',
        unitId: 'ch09-u1',
        type: 'calculation',
        difficulty: 2,
        title: '最高频率与抗混叠最小采样率计算',
        prompt: '已知实信号 $x(t) = \\cos(200\\pi t) + 3\\sin(500\\pi t)$，求无混叠重构所需的最小采样频率 $f_s$（单位：Hz），并说明若以 $f_s = 400\\text{ Hz}$ 采样，高频分量会混叠到多少 Hz？',
        referenceAnswer:
          '两分量频率分别为 $f_1 = 100\\text{ Hz}$、$f_2 = 250\\text{ Hz}$，故最高频率 $f_{\\max}=250\\text{ Hz}$，最小采样率需满足 $f_s > 2 f_{\\max} = 500\\text{ Hz}$。\n\n若以 $400\\text{ Hz}$ 采样，$250\\text{ Hz}$ 经周期延拓折返至 $|250 - 400| = 150\\text{ Hz}$。',
        rubricPoints: ['正确换算角频率 $\\omega=2\\pi f$', '得出 $f_s > 500\\text{ Hz}$', '正确算出折返混叠频率 $150\\text{ Hz}$'],
        hint: '注意 $\\cos(\\omega t) = \\cos(2\\pi f t)$，先除以 $2\\pi$ 得到 Hz。',
        tags: ['采样定理', '混叠'],
      },
    ],
  };
  return JSON.stringify(sample, null, 2);
}
