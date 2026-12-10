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
 * Ready-to-edit JSON template for the user to add future lectures (U11+).
 */
export function getCustomChapterTemplate(): string {
  const sample = {
    id: 'ch11-custom-topic',
    order: 11,
    code: 'U11',
    moduleTitle: '阶段五 · 自定义扩展单元',
    title: '小波分析与时频局部化（模板示例）',
    subtitle: '短时傅里叶变换（STFT）、海森堡不确定性与多分辨率小波基',
    prerequisites: ['ch10'],
    units: [
      {
        id: 'ch11-u1',
        title: '短时傅里叶变换与时频分辨率权衡',
        subtitle: '固定窗宽的局限与多分辨率分析的动机',
        difficulty: 2,
        estimatedMinutes: 10,
        oneLiner: '短时傅里叶变换通过加窗截取局部信号换取时间定位，但受海森堡不确定性原理制约，时宽与频宽的乘积存在严格下界。',
        intuition: '用窄窗看清瞬时爆裂音的时间点却分不清音高，用宽窗测准音高却糊掉了发生时刻——小波分析通过高频用窄窗、低频用宽窗打破这一僵局。',
        formalContent:
          '对信号 $x(t)$ 加平移窗函数 $w(t-\\tau)$ 得短时傅里叶变换：\n\n$$\\text{STFT}_x(\\tau, f) = \\int_{-\\infty}^{+\\infty} x(t) w^*(t - \\tau) e^{-i 2\\pi f t}\\,dt$$\n\n其时频不确定性满足 $\\Delta t \\cdot \\Delta f \\ge \\frac{1}{4\\pi}$。',
        workedExample: {
          title: '比较窄窗与宽窗 STFT 的分辨率特点',
          question: '若将高斯分析窗的时域标准差 $\\Delta t$ 缩小为原来的一半，频域分辨率 $\\Delta f$ 会如何变化？',
          steps: [
            '高斯窗恰好取到海森堡不确定性下界 $\\Delta t \\cdot \\Delta f = \\frac{1}{4\\pi}$。',
            '时域标准差减半后，频域宽度必然加倍，因此时间定位更精但频率分辨变粗。',
          ],
          takeaway: 'STFT 窗宽一旦固定，全频带只能共用同一套时频网格。',
        },
        memoryCards: [
          {
            name: '时频海森堡不确定性下界',
            formula: '$$\\Delta t \\cdot \\Delta f \\ge \\frac{1}{4\\pi}$$',
            condition: '高斯窗达到等号下界',
          },
        ],
        boundaryTraps: [
          '增大 FFT 补零点数只能平滑插值频谱外观，并不能突破窗宽决定的真实物理频率分辨率。',
        ],
        feynmanPrompt: '为什么经典傅里叶变换无法区分“先响 440Hz 再响 880Hz”和“同时响两个音”？加窗 STFT 如何缓解这一问题？',
        feynmanRubric: [
          '说明全局傅里叶变换对整个时间轴积分，丢失了频率出现的先后时刻',
          '说明加窗局部变换在时频平面给出局部能量分布，但受时频测不准原理制约',
        ],
        tags: ['时频分析', '小波', '信号处理'],
      },
    ],
    exercises: [
      {
        id: 'ch11-ex1',
        unitId: 'ch11-u1',
        type: 'calculation',
        difficulty: 2,
        title: '高斯窗时频分辨率极限计算',
        prompt: '某高斯分析窗的时域有效宽度 $\\Delta t = 0.01\\text{ s}$，根据海森堡下界求其最小可能频域宽度 $\\Delta f$（保留 $\\pi$）。',
        referenceAnswer:
          '由高斯窗取到海森堡下界 $\\Delta t \\cdot \\Delta f = \\frac{1}{4\\pi}$，代入 $\\Delta t = 0.01\\text{ s}$ 得：\n$$\\Delta f = \\frac{1}{4\\pi \\times 0.01} = \\frac{25}{\\pi}\\text{ Hz}$$',
        rubricPoints: ['写出不确定性下界 $\\Delta t \\cdot \\Delta f \\ge \\frac{1}{4\\pi}$', '正确代入算出 $\\frac{25}{\\pi}\\text{ Hz}$'],
        hint: '直接将 $\\Delta t = 10^{-2}$ 代入 $\\Delta t \\cdot \\Delta f = \\frac{1}{4\\pi}$。',
        tags: ['时频分析'],
      },
    ],
  };
  return JSON.stringify(sample, null, 2);
}
