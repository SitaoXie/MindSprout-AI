import type { Chapter, LearningState } from '../types/learning';
import type { FormulaMasteryMap } from '../types/formula';
import type { ExamPaperRecord } from '../types/exam';
import type {
  TeacherBankProgressMap,
  TeacherChapterCode,
  TeacherQuestionCategory,
} from '../types/teacherBank';
import type {
  AgentAnnotatedImagePayload,
  AgentBlackboard,
  AgentDiagramPayload,
  AgentLearnerProfile,
  AgentPlotPayload,
  AgentPythonResult,
  AgentQuizKind,
  AgentQuizOption,
  AgentQuizPayload,
  AgentToolCall,
  AgentToolName,
  AgentToolTrace,
} from '../types/agent';
import { getUnitGuide } from '../data/unitGuides';
import { ALL_EXAM_PAPERS } from '../data/exams';
import { buildMasterFormulaCatalog, computeFormulaStats, getMasteryLevel } from './formulaVault';
import { parseNumericInput } from './examEngine';
import {
  computeChapterMastery,
  getCognitiveBoundaryRecommendations,
  getDueReviewCards,
} from './srs';
import {
  computeTeacherBankStats,
  filterTeacherQuestions,
  getQuestionStatus,
  pickTeacherQuestionCandidate,
  TEACHER_CATEGORY_META,
  TEACHER_CHAPTER_META,
  TEACHER_QUESTION_BY_NUMBER,
  TEACHER_QUESTIONS,
} from './teacherBank';
import {
  buildDeterministicLearnerProfile,
  mergeLearnerProfile,
  serializeLearnerProfileForPrompt,
} from './learnerProfile';
import { applyBlackboardUpdate } from './blackboard';
import { normalizePlotPayload } from './plotEngine';
import { runLocalMathFallback, runPythonInBrowser } from './pythonSandbox';
import {
  normalizeAnnotatedImagePayload,
  normalizeDiagramPayload,
  type SessionImageRef,
} from './imageAnnotator';

export interface AgentToolContext {
  chapters: Chapter[];
  learningState: LearningState;
  formulaMastery: FormulaMasteryMap;
  examRecords: Record<string, ExamPaperRecord>;
  teacherBankProgress?: TeacherBankProgressMap;
  learnerProfile?: AgentLearnerProfile | null;
  blackboard?: AgentBlackboard | null;
  sessionImages?: SessionImageRef[];
  nowMs?: number;
}

export interface AgentToolDefinition {
  name: AgentToolName;
  label: string;
  description: string;
  parameters: string;
}

export const AGENT_TOOL_DEFINITIONS: AgentToolDefinition[] = [
  {
    name: 'get_learning_overview',
    label: '查看全局学情总览',
    description:
      '获取所有章节(U01-U11)的完成率、错题统计、到期复习卡数、公式串记掌握度、半开卷刷卷成绩以及认知边界推荐单元。',
    parameters: '{}（无需参数）',
  },
  {
    name: 'get_mistakes',
    label: '检索错题记录',
    description: '查看用户的错题本记录，返回题干、错误次数、连对次数、最近错误作答及关联单元。',
    parameters: '{"chapterCode?": "如 U01 或 ALL", "status?": "active | mastered | all", "limit?": 8}',
  },
  {
    name: 'search_knowledge',
    label: '检索全局知识点与公式',
    description: '按关键词或章节代码在全课程知识点、闭卷易错坑与 134 条核心公式库中检索。',
    parameters: '{"query": "关键词，如 香农熵 / 卡尔曼 / QAOA", "chapterCode?": "可选 U01-U11", "limit?": 6}',
  },
  {
    name: 'get_unit_detail',
    label: '读取知识单元精讲',
    description: '获取指定知识单元(unitId)或章节(chapterCode)的完整定义、直觉、核心公式、易错陷阱与例题清单。',
    parameters: '{"unitId?": "如 ch01-u2", "chapterCode?": "如 U03"}',
  },
  {
    name: 'get_weak_formulas',
    label: '查看薄弱公式清单',
    description: '获取尚未牢记(shaky 或 unseen)的核心公式列表，适合出计算题或公式辨析题。',
    parameters: '{"chapterCode?": "可选 U01-U11", "limit?": 10}',
  },
  {
    name: 'search_teacher_bank',
    label: '检索老师 1044 精校题库',
    description:
      '按章节（U01-U10 / BIO / CROSS）、题型（concept/derivation/calculation/design/case/essay/frontier）、关键词或题号检索老师提供的 1,044 道精校练习题库。',
    parameters:
      '{"chapterCode?":"U01-U10|BIO|CROSS|ALL","category?":"concept|derivation|calculation|design|case|essay|frontier|ALL","query?":"关键词或题号如 Q534","onlyUnmastered?":true,"limit?":6}',
  },
  {
    name: 'pick_teacher_question',
    label: '从老师题库抽取原题',
    description:
      '从老师 1,044 道精校练习题库中直接抽取 1 道原题（支持指定题号 questionNumber，或按章节/题型/关键词智能挑题），同时向导师返回完整原题题干与精校参考解答，并在对话下方渲染可作答卡片。',
    parameters:
      '{"questionNumber?":534,"chapterCode?":"U01-U10|BIO|CROSS|ALL","category?":"concept|derivation|calculation|design|case|essay|frontier|ALL","query?":"可选关键词","onlyUnmastered?":true,"excludeNumbers?":[1,2]}',
  },
  {
    name: 'update_learner_memory',
    label: '更新长期学情画像记忆',
    description:
      '将对学生的阶段性学习进度评估、已知/已掌握内容、薄弱点/易错坑、未学点与下一阶段建议写入跨会话持久化的长期记忆，供后续所有对话持续复用。',
    parameters:
      '{"progressSummary?":"整体进度与备考阶段评估","knownPoints?":["已掌握/已知点"],"weakPoints?":["薄弱点/易错公式"],"unlearnedPoints?":["尚未学习的章节/知识点"],"studyRecommendations?":["下一步学习建议"],"removeWeakPoints?":["已攻克可移除的薄弱点"],"removeUnlearnedPoints?":["已学完可移除的未学点"],"mode?":"merge | replace"}',
  },
  {
    name: 'update_blackboard',
    label: '更新 AI 导师黑板',
    description:
      '将逐题讲解或长推导中可复用的关键结论、已知条件、中间结果、核心公式或易错边界写入对话上方的可折叠「AI 导师黑板」，让学生随时查看，避免每次重复输出。需要补充或换题时再调用更新。',
    parameters:
      '{"mode":"replace | append | clear","title?":"黑板标题（如 Q534 推导黑板）","content":"Markdown + LaTeX 板书内容"}',
  },
  {
    name: 'create_practice_quiz',
    label: '生成互动教学题目',
    description:
      '在对话中直接渲染一张可交互作答的练习题卡片（支持 choice 单选、multi 多选、numeric 数值计算、short 简答推导）。每次教学互动最多出 1 道靶向题。',
    parameters:
      '{"kind":"choice|multi|numeric|short","chapterCode":"U01","unitId?":"ch01-u1","title":"短标题","prompt":"完整题干(支持LaTeX)","options?":[{"id":"A","text":"..."}],"correctOptionIds?":["A"],"acceptedNumber?":2.5,"tolerance?":0.02,"unitLabel?":"bits","referenceAnswer":"标准答案","hint?":"提示","explanation":"完整解析"}',
  },
  {
    name: 'render_plot',
    label: '绘制声明式科学函数与频谱图',
    description:
      '用安全声明式 JSON 在对话中渲染矢量科学图（mathjs 求值，支持复数 abs/arg/re/im/i/j 及 rect/tri/sinc/Sa/u/sgn/H2/log2）。支持连续曲线 line、离散针状图 stem（傅里叶级数 cn）、冲激箭头 impulse（δ(f-f0)）、幅度/相位双面板（layout: stack | side_by_side）、阴影频带 shade 与平移箭头 arrow，亦支持可选 sliders 参数化滑块。',
    parameters:
      '{"title":"Q504 频移示意","layout":"stack|side_by_side","panels":[{"title?":"幅度谱","xLabel":"f (Hz)","yLabel":"|X(f)|","xRange":[-300,300],"traces":[{"type":"line","expr":"rect(f/100)","label":"X(f)"},{"type":"stem","points":[[0,1],[1,0.5]],"label":"|c_n|"},{"type":"impulse","points":[[-200,0.5],[200,0.5]],"pointLabels":["0.5δ(f+200)","0.5δ(f-200)"],"label":"余弦FT"}],"annotations":[{"type":"arrow","from":[0,1.1],"to":[200,1.1],"text":"右移 200 Hz"},{"type":"shade","xFrom":-50,"xTo":50,"label":"基带"}]}],"sliders?":[{"name":"fs","label":"采样率","min":80,"max":360,"step":5,"default":260,"unit":"Hz"}]}',
  },
  {
    name: 'run_python',
    label: '运行浏览器 Python 数值验算沙箱',
    description:
      '在浏览器本地 Pyodide 沙箱中执行 Python（支持 math / cmath / numpy），用于精确验算对数与熵（如 log2(0.625)）、核对帕塞瓦尔等式两侧、对任意信号做 FFT 求频谱数据（可再传给 render_plot 绘图）或生成自洽题目参数。结果会返回给导师并在对话中展示可重新运行的验算卡。',
    parameters:
      '{"title?":"帕塞瓦尔与 FFT 验算","purpose?":"核对时频能量守恒","code":"import math\\nprint(round(math.log2(0.625), 6))"}',
  },
  {
    name: 'interactive_widget',
    label: '生成带滑块与动画的交互实验图',
    description:
      '生成可实时拖动滑块的参数化图形或旋转指针动画。内置三大课程精选预设 preset："sampling_aliasing"（拖动采样率 fs 看混叠重叠）、"pulse_sinc_scaling"（拖动脉宽 δ 看 sinc 主瓣反向展宽）、"rotating_phasors"（反向旋转指针合成余弦动画）；也可自定义 panels + sliders + readouts。',
    parameters:
      '{"preset?":"sampling_aliasing | pulse_sinc_scaling | rotating_phasors","title?":"自定义标题","sliders?":[{"name":"delta","label":"脉宽 δ","min":0.25,"max":2.5,"step":0.05,"default":1,"unit":"s"}],"panels?":[...],"readouts?":[{"label":"2B","expr":"2*B","unit":"Hz"}]}',
  },
  {
    name: 'render_diagram',
    label: '绘制 Mermaid 结构图与信道图',
    description:
      '使用 Mermaid 安全渲染结构图，适用于 Huffman 编码树、马尔可夫链 X→Y→Z（DPI）、BSC/BEC 信道转移图及通信/控制/状态估计系统框图。',
    parameters:
      '{"title":"马尔可夫链与 DPI 示意","diagramType?":"Huffman树|马尔可夫链|信道转移图|系统框图","code":"graph LR\\n  X[信源 X] --> Y[观测 Y] --> Z[处理 Z]","caption?":"图注说明"}',
  },
  {
    name: 'annotate_image',
    label: '在学生手写照片上框选批注',
    description:
      '在学生上传的手写推导/题干照片上叠加带编号的彩色坐标框与批注文字，直接定位符号错误、漏项或正确步骤。坐标 box_2d 采用 [ymin, xmin, ymax, xmax]（0~1000 归一化或 0~1 小数），也可传 x/y/width/height。',
    parameters:
      '{"imageIndex?":1,"imageId?":"可选图片ID，默认最新一张","title?":"手写推导逐行批注","summary?":"总体批改结论","annotations":[{"box_2d":[320,180,430,680],"label":"第3行符号错误","comment":"这里 -(-1) 应为 +1，导致后续常数项偏差 2。","severity":"error|warning|correct|tip"}]}',
  },
];

export const TOOL_LABELS: Record<AgentToolName, string> = AGENT_TOOL_DEFINITIONS.reduce(
  (acc, item) => {
    acc[item.name] = item.label;
    return acc;
  },
  {} as Record<AgentToolName, string>,
);

const VALID_TOOL_NAMES = new Set<string>(AGENT_TOOL_DEFINITIONS.map((d) => d.name));

export function restoreAgentLatexEscapes(text: string): string {
  return text
    .replace(/\f(?=[a-zA-Z])/g, '\\f')
    .replace(/\t(?=(?:ext|imes|heta|au|o\b|op|ilde|riangle|an\b|anh\b))/g, '\\t')
    .replace(/\x08(?=[a-zA-Z])/g, '\\b')
    .replace(/\r(?=(?:ight|ho|m\b|angle|ceil|floor|vert|brace))/g, '\\r');
}

function deepRestoreStrings(value: unknown): unknown {
  if (typeof value === 'string') return restoreAgentLatexEscapes(value);
  if (Array.isArray(value)) return value.map(deepRestoreStrings);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = deepRestoreStrings(v);
    }
    return out;
  }
  return value;
}

export function parseLenientJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace === -1 || lastBrace <= firstBrace) return null;

  const slice = trimmed.slice(firstBrace, lastBrace + 1);
  try {
    const parsed = JSON.parse(slice);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return deepRestoreStrings(parsed) as Record<string, unknown>;
    }
  } catch {
    const repaired = slice.replace(/\\(?!["\\/bfnrtu])/g, '\\\\');
    try {
      const parsed = JSON.parse(repaired);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return deepRestoreStrings(parsed) as Record<string, unknown>;
      }
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Extract structured `<tool_call>{...}</tool_call>` blocks from model output.
 * Also supports fenced ```tool_call ... ``` blocks for robustness across local models.
 */
export function parseAgentToolCalls(rawText: string): {
  toolCalls: AgentToolCall[];
  cleanText: string;
} {
  const toolCalls: AgentToolCall[] = [];
  let counter = 0;

  const tryPush = (inner: string) => {
    const parsed = parseLenientJsonObject(inner);
    if (!parsed) return false;
    const rawName = String(parsed.name ?? parsed.tool ?? '').trim();
    if (!VALID_TOOL_NAMES.has(rawName)) return false;
    const args =
      parsed.arguments && typeof parsed.arguments === 'object' && !Array.isArray(parsed.arguments)
        ? (parsed.arguments as Record<string, unknown>)
        : parsed.args && typeof parsed.args === 'object' && !Array.isArray(parsed.args)
          ? (parsed.args as Record<string, unknown>)
          : {};
    counter += 1;
    toolCalls.push({
      id: `tc-${Date.now()}-${counter}`,
      name: rawName as AgentToolName,
      arguments: args,
    });
    return true;
  };

  let cleanText = rawText.replace(/<tool_call>\s*([\s\S]*?)\s*<\/tool_call>/gi, (match, inner) => {
    return tryPush(String(inner)) ? '' : match;
  });

  cleanText = cleanText.replace(/```(?:tool_call|tool)\s*([\s\S]*?)```/gi, (match, inner) => {
    return tryPush(String(inner)) ? '' : match;
  });

  return {
    toolCalls,
    cleanText: cleanText.replace(/\n{3,}/g, '\n\n').trim(),
  };
}

const SIMULATED_TOOL_LINE_RE = /^[ \t]*\[(?:工具|tool)\s+([a-z_]+)\s*(?:->|→|：|:)[^\]]*\][ \t]*$/gim;

/**
 * Detect plain-text lines where the model imitated a tool execution trace
 * (e.g. `[工具 update_blackboard -> 已重写黑板「...」(v10)]`) without actually
 * emitting a real `<tool_call>{...}</tool_call>` block.
 */
export function detectSimulatedToolCallLines(text: string): AgentToolName[] {
  if (!text) return [];
  const found = new Set<AgentToolName>();
  SIMULATED_TOOL_LINE_RE.lastIndex = 0;
  let match: RegExpExecArray | null = null;
  while ((match = SIMULATED_TOOL_LINE_RE.exec(text)) !== null) {
    const candidate = match[1]?.trim() ?? '';
    if (VALID_TOOL_NAMES.has(candidate)) {
      found.add(candidate as AgentToolName);
    }
  }
  return Array.from(found);
}

/**
 * Strip fake `[工具 <valid_tool> -> ...]` lines from assistant prose or history so they
 * never pollute UI display or poison future in-context turns.
 */
export function stripSimulatedToolCallLines(text: string): string {
  if (!text) return '';
  SIMULATED_TOOL_LINE_RE.lastIndex = 0;
  return text
    .replace(SIMULATED_TOOL_LINE_RE, (full, rawName: string) =>
      VALID_TOOL_NAMES.has((rawName ?? '').trim()) ? '' : full,
    )
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizeQuizPayload(
  args: Record<string, unknown>,
  chapters: Chapter[],
): AgentQuizPayload {
  const rawKind = String(args.kind ?? 'choice').toLowerCase();
  const kind: AgentQuizKind =
    rawKind === 'multi' || rawKind === 'numeric' || rawKind === 'short' ? rawKind : 'choice';

  const chapterCode = String(args.chapterCode ?? 'U01').trim().toUpperCase() || 'U01';
  const matchedChapter = chapters.find((c) => c.code.toUpperCase() === chapterCode);
  const rawUnitId = typeof args.unitId === 'string' && args.unitId.trim() ? args.unitId.trim() : undefined;
  const matchedUnit =
    matchedChapter?.units.find((u) => u.id === rawUnitId) ?? matchedChapter?.units[0];

  const options: AgentQuizOption[] | undefined = Array.isArray(args.options)
    ? args.options
        .map((opt, idx) => {
          const fallbackId = String.fromCharCode(65 + idx);
          if (typeof opt === 'string') {
            return { id: fallbackId, text: opt.trim() };
          }
          if (opt && typeof opt === 'object') {
            const obj = opt as Record<string, unknown>;
            return {
              id: String(obj.id ?? fallbackId).trim().toUpperCase(),
              text: String(obj.text ?? obj.label ?? '').trim(),
            };
          }
          return null;
        })
        .filter((o): o is AgentQuizOption => Boolean(o && o.text))
    : undefined;

  const rawCorrectIds = Array.isArray(args.correctOptionIds)
    ? args.correctOptionIds.map((id) => String(id).trim().toUpperCase()).filter(Boolean)
    : typeof args.correctOptionId === 'string' && args.correctOptionId.trim()
      ? [args.correctOptionId.trim().toUpperCase()]
      : undefined;

  const acceptedNumber =
    args.acceptedNumber !== undefined && args.acceptedNumber !== null && String(args.acceptedNumber) !== ''
      ? Number(args.acceptedNumber)
      : undefined;

  const tolerance =
    args.tolerance !== undefined && Number.isFinite(Number(args.tolerance))
      ? Math.max(1e-6, Number(args.tolerance))
      : 0.02;

  const referenceAnswer = String(
    args.referenceAnswer ??
      (rawCorrectIds?.length
        ? rawCorrectIds.join('、')
        : acceptedNumber !== undefined && Number.isFinite(acceptedNumber)
          ? String(acceptedNumber)
          : '请结合核心定义与公式推导作答'),
  ).trim();

  return {
    id: `quiz-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind,
    chapterCode: matchedChapter?.code ?? chapterCode,
    chapterId: matchedChapter?.id,
    unitId: matchedUnit?.id ?? rawUnitId,
    title: String(args.title ?? `${chapterCode} 靶向互动题`).trim(),
    prompt: String(args.prompt ?? '').trim(),
    options: kind === 'choice' || kind === 'multi' ? options : undefined,
    correctOptionIds: kind === 'choice' || kind === 'multi' ? rawCorrectIds : undefined,
    acceptedNumber:
      kind === 'numeric' && acceptedNumber !== undefined && Number.isFinite(acceptedNumber)
        ? acceptedNumber
        : undefined,
    tolerance: kind === 'numeric' ? tolerance : undefined,
    unitLabel: typeof args.unitLabel === 'string' ? args.unitLabel.trim() : undefined,
    referenceAnswer,
    hint: typeof args.hint === 'string' && args.hint.trim() ? args.hint.trim() : undefined,
    explanation: String(args.explanation ?? referenceAnswer).trim(),
  };
}

export interface AgentToolExecutionOutcome {
  trace: AgentToolTrace;
  emittedQuiz?: AgentQuizPayload;
  emittedPlot?: AgentPlotPayload;
  emittedPythonRun?: AgentPythonResult;
  emittedDiagram?: AgentDiagramPayload;
  emittedAnnotatedImage?: AgentAnnotatedImagePayload;
  updatedLearnerProfile?: AgentLearnerProfile;
  blackboardUpdated?: boolean;
  updatedBlackboard?: AgentBlackboard | null;
}

/**
 * Execute a single Agent tool deterministically against the user's real global learning data.
 */
export function executeAgentTool(
  toolCall: AgentToolCall,
  ctx: AgentToolContext,
): AgentToolExecutionOutcome {
  const started = Date.now();
  const nowMs = ctx.nowMs ?? Date.now();
  const label = TOOL_LABELS[toolCall.name] ?? toolCall.name;

  try {
    if (toolCall.name === 'get_learning_overview') {
      const totalUnits = ctx.chapters.reduce((sum, ch) => sum + ch.units.length, 0);
      const completedUnits = ctx.learningState.completedUnitIds.length;
      const activeMistakes = Object.values(ctx.learningState.mistakes).filter(
        (m) => m.status === 'active',
      );
      const masteredMistakes = Object.values(ctx.learningState.mistakes).filter(
        (m) => m.status === 'mastered',
      );
      const dueCards = getDueReviewCards(ctx.learningState.reviewCards, nowMs);
      const recs = getCognitiveBoundaryRecommendations(ctx.chapters, ctx.learningState, nowMs, 4);

      const formulas = buildMasterFormulaCatalog(ctx.chapters);
      const formulaStats = computeFormulaStats(formulas, ctx.formulaMastery);

      const chapterBreakdown = ctx.chapters
        .slice()
        .sort((a, b) => a.order - b.order)
        .map((ch) => {
          const done = ch.units.filter((u) =>
            ctx.learningState.completedUnitIds.includes(u.id),
          ).length;
          const chMistakes = activeMistakes.filter((m) => m.chapterId === ch.id).length;
          const masteryPct = Math.round(computeChapterMastery(ch, ctx.learningState) * 100);
          return `${ch.code} ${ch.title}: 单元 ${done}/${ch.units.length}, 综合掌握 ${masteryPct}%, 活跃错题 ${chMistakes}`;
        });

      const examSummaries = Object.values(ctx.examRecords).map((rec) => {
        const paper = ALL_EXAM_PAPERS.find((p) => p.id === rec.paperId);
        return `${paper?.title ?? rec.paperId}: 最高 ${rec.bestPct}% (练 ${rec.attempts} 次)`;
      });

      const teacherStats = computeTeacherBankStats(
        TEACHER_QUESTIONS,
        ctx.teacherBankProgress ?? {},
      );

      const completedSet = new Set(ctx.learningState.completedUnitIds);
      const unlearnedChapters = ctx.chapters
        .slice()
        .sort((a, b) => a.order - b.order)
        .map((ch) => {
          const remaining = ch.units.filter((u) => !completedSet.has(u.id));
          if (remaining.length === 0) return null;
          return `${ch.code}（剩 ${remaining.length}/${ch.units.length} 节）：${remaining
            .slice(0, 3)
            .map((u) => u.title)
            .join('、')}`;
        })
        .filter((item): item is string => Boolean(item));

      const output = [
        `【全局进度】已完成微单元 ${completedUnits}/${totalUnits}；活跃错题 ${activeMistakes.length} 道（已攻克 ${masteredMistakes.length} 道）；到期遗忘曲线卡 ${dueCards.length} 张。`,
        `【公式串记】共 ${formulaStats.total} 条：已牢记 ${formulaStats.mastered} (${formulaStats.masteredPct}%)，待巩固 ${formulaStats.shaky}，未背 ${formulaStats.unseen}。`,
        `【老师 1044 精校题库】共 ${teacherStats.total} 题（含公式 ${teacherStats.withMath} 题）：已掌握 ${teacherStats.mastered}，待巩固 ${teacherStats.review}，收藏 ${teacherStats.bookmarked}；可随时用 search_teacher_bank / pick_teacher_question 抽原题。`,
        `【各章状态】\n${chapterBreakdown.join('\n')}`,
        unlearnedChapters.length > 0
          ? `【尚未学习单元清单】\n${unlearnedChapters.join('\n')}`
          : '【尚未学习单元清单】所有章节微单元均已标记完成。',
        examSummaries.length > 0
          ? `【半开卷刷卷记录】\n${examSummaries.slice(0, 6).join('\n')}`
          : '【半开卷刷卷记录】暂无交卷记录。',
        recs.length > 0
          ? `【认知边界优先推荐】\n${recs
              .map((r, i) => `${i + 1}. [${r.chapterCode}] ${r.title} (${r.unitId}) — ${r.reason}`)
              .join('\n')}`
          : '',
        ctx.learnerProfile ? serializeLearnerProfileForPrompt(ctx.learnerProfile) : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      return {
        trace: {
          id: toolCall.id,
          name: toolCall.name,
          label,
          arguments: toolCall.arguments,
          summary: `已读取 ${ctx.chapters.length} 章进度 · 活跃错题 ${activeMistakes.length} 道 · 公式掌握 ${formulaStats.mastered}/${formulaStats.total}`,
          output,
          ok: true,
          durationMs: Date.now() - started,
        },
      };
    }

    if (toolCall.name === 'get_mistakes') {
      const chapterFilter = String(toolCall.arguments.chapterCode ?? 'ALL').trim().toUpperCase();
      const statusFilter = String(toolCall.arguments.status ?? 'active').trim().toLowerCase();
      const limit = Math.max(1, Math.min(12, Number(toolCall.arguments.limit ?? 8) || 8));

      const chapterById = new Map(ctx.chapters.map((c) => [c.id, c]));
      const filtered = Object.values(ctx.learningState.mistakes)
        .filter((m) => {
          if (statusFilter !== 'all' && m.status !== statusFilter) return false;
          if (chapterFilter && chapterFilter !== 'ALL') {
            const ch = chapterById.get(m.chapterId);
            if (!ch || ch.code.toUpperCase() !== chapterFilter) return false;
          }
          return true;
        })
        .sort((a, b) => b.wrongCount - a.wrongCount || b.lastPracticedAt - a.lastPracticedAt)
        .slice(0, limit);

      if (filtered.length === 0) {
        return {
          trace: {
            id: toolCall.id,
            name: toolCall.name,
            label,
            arguments: toolCall.arguments,
            summary: `筛选条件下无错题记录（${chapterFilter}/${statusFilter}）`,
            output:
              '当前筛选条件下没有错题记录。建议改用 get_weak_formulas 或 get_learning_overview 挑选薄弱章节/未掌握公式主动出诊断题。',
            ok: true,
            durationMs: Date.now() - started,
          },
        };
      }

      const lines = filtered.map((m, idx) => {
        const ch = chapterById.get(m.chapterId);
        const ex = ch?.exercises.find((e) => e.id === m.exerciseId);
        const unit = ch?.units.find((u) => u.id === m.unitId);
        const optionText =
          ex?.options && ex.options.length > 0
            ? `选项：${ex.options.map((o) => `${o.id}.${o.text}`).join(' | ')}`
            : '';
        return [
          `${idx + 1}. [${ch?.code ?? m.chapterId} · ${unit?.title ?? m.unitId}] ${ex?.title ?? m.exerciseId} (${m.status === 'active' ? '待攻克' : '已掌握'})`,
          `   错误 ${m.wrongCount} 次 / 连对 ${m.consecutiveCorrect} 次 / 最近得分 ${m.lastScore}`,
          ex ? `   题干：${ex.prompt.slice(0, 180)}` : '',
          optionText ? `   ${optionText.slice(0, 220)}` : '',
          `   上次错误作答：${m.lastUserAnswer.slice(0, 100) || '(空)'}`,
          ex ? `   标准参考要点：${ex.referenceAnswer.slice(0, 180)}` : '',
        ]
          .filter(Boolean)
          .join('\n');
      });

      return {
        trace: {
          id: toolCall.id,
          name: toolCall.name,
          label,
          arguments: toolCall.arguments,
          summary: `检索到 ${filtered.length} 条错题记录`,
          output: lines.join('\n\n'),
          ok: true,
          durationMs: Date.now() - started,
        },
      };
    }

    if (toolCall.name === 'search_knowledge') {
      const query = String(toolCall.arguments.query ?? '').trim().toLowerCase();
      const chapterFilter = String(toolCall.arguments.chapterCode ?? 'ALL').trim().toUpperCase();
      const limit = Math.max(1, Math.min(10, Number(toolCall.arguments.limit ?? 6) || 6));

      const unitMatches: { score: number; text: string }[] = [];
      for (const ch of ctx.chapters) {
        if (chapterFilter && chapterFilter !== 'ALL' && ch.code.toUpperCase() !== chapterFilter) {
          continue;
        }
        for (const u of ch.units) {
          const guide = getUnitGuide(u.id);
          const hay = [
            ch.code,
            ch.title,
            u.title,
            u.subtitle,
            u.oneLiner,
            u.intuition,
            u.tags.join(' '),
            u.boundaryTraps.join(' '),
            guide?.coreFormulas.map((f) => `${f.title} ${f.formula} ${f.oneLineRead}`).join(' ') ?? '',
          ]
            .join(' ')
            .toLowerCase();

          const terms = query.split(/\s+/).filter(Boolean);
          const hits =
            terms.length === 0 ? 1 : terms.filter((t) => hay.includes(t)).length;
          if (hits === 0) continue;

          const titleBoost = query && u.title.toLowerCase().includes(query) ? 3 : 0;
          const formulasPreview = (guide?.coreFormulas ?? [])
            .slice(0, 2)
            .map((f) => `${f.title}: ${f.formula}`)
            .join('；');

          unitMatches.push({
            score: hits + titleBoost,
            text: `[${ch.code} · ${u.id}] ${u.title}\n一句话：${u.oneLiner}\n易错坑：${u.boundaryTraps[0] ?? '无'}${formulasPreview ? `\n核心公式：${formulasPreview}` : ''}`,
          });
        }
      }

      const formulas = buildMasterFormulaCatalog(ctx.chapters);
      const formulaMatches = query
        ? formulas
            .filter((f) => {
              if (chapterFilter && chapterFilter !== 'ALL' && f.chapterCode !== chapterFilter) {
                return false;
              }
              return `${f.chapterCode} ${f.title} ${f.formula} ${f.plainRead}`
                .toLowerCase()
                .includes(query);
            })
            .slice(0, 4)
        : [];

      const topUnits = unitMatches
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map((m) => m.text);

      const outputParts: string[] = [];
      if (topUnits.length > 0) {
        outputParts.push(`【匹配知识单元 (${topUnits.length})】\n${topUnits.join('\n\n')}`);
      }
      if (formulaMatches.length > 0) {
        outputParts.push(
          `【匹配核心公式 (${formulaMatches.length})】\n${formulaMatches
            .map((f) => `- [${f.chapterCode}] ${f.title}: ${f.formula}（${f.plainRead}）`)
            .join('\n')}`,
        );
      }

      const output =
        outputParts.length > 0
          ? outputParts.join('\n\n')
          : `未找到与“${query || chapterFilter}”直接匹配的知识点，可尝试更短关键词或先调用 get_learning_overview。`;

      return {
        trace: {
          id: toolCall.id,
          name: toolCall.name,
          label,
          arguments: toolCall.arguments,
          summary: `命中 ${topUnits.length} 个知识单元 · ${formulaMatches.length} 条公式`,
          output,
          ok: true,
          durationMs: Date.now() - started,
        },
      };
    }

    if (toolCall.name === 'get_unit_detail') {
      const unitId = String(toolCall.arguments.unitId ?? '').trim();
      const chapterCode = String(toolCall.arguments.chapterCode ?? '').trim().toUpperCase();

      let targetChapter: Chapter | undefined;
      let targetUnit = undefined as Chapter['units'][number] | undefined;

      if (unitId) {
        for (const ch of ctx.chapters) {
          const found = ch.units.find((u) => u.id === unitId);
          if (found) {
            targetChapter = ch;
            targetUnit = found;
            break;
          }
        }
      }

      if (!targetUnit && chapterCode) {
        targetChapter = ctx.chapters.find((c) => c.code.toUpperCase() === chapterCode);
        targetUnit = targetChapter?.units[0];
      }

      if (!targetChapter || !targetUnit) {
        return {
          trace: {
            id: toolCall.id,
            name: toolCall.name,
            label,
            arguments: toolCall.arguments,
            summary: '未找到指定知识单元',
            output: `找不到 unitId="${unitId}" 或 chapterCode="${chapterCode}" 对应的知识单元。`,
            ok: false,
            durationMs: Date.now() - started,
          },
        };
      }

      const guide = getUnitGuide(targetUnit.id);
      const unitExercises = targetChapter.exercises.filter((e) => e.unitId === targetUnit!.id);
      const isDone = ctx.learningState.completedUnitIds.includes(targetUnit.id);

      const output = [
        `【${targetChapter.code} · ${targetUnit.title} (${targetUnit.id})】状态：${isDone ? '已完成' : '未完成'}`,
        `一句话核心：${targetUnit.oneLiner}`,
        `直觉理解：${targetUnit.intuition}`,
        guide?.coreFormulas.length
          ? `核心公式：\n${guide.coreFormulas
              .map((f) => `- ${f.title}: ${f.formula} — ${f.oneLineRead}`)
              .join('\n')}`
          : targetUnit.memoryCards?.length
            ? `核心公式：\n${targetUnit.memoryCards
                .map((m) => `- ${m.name}: ${m.formula}${m.condition ? `（${m.condition}）` : ''}`)
                .join('\n')}`
            : '',
        `闭卷高频陷阱：\n${targetUnit.boundaryTraps.map((t) => `- ${t}`).join('\n')}`,
        `费曼自测评分点：\n${targetUnit.feynmanRubric.map((r) => `- ${r}`).join('\n')}`,
        unitExercises.length > 0
          ? `关联题库（${unitExercises.length} 题）：${unitExercises.map((e) => `${e.title}[${e.type}]`).join('；')}`
          : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      return {
        trace: {
          id: toolCall.id,
          name: toolCall.name,
          label,
          arguments: toolCall.arguments,
          summary: `已读取 ${targetChapter.code} · ${targetUnit.title}`,
          output,
          ok: true,
          durationMs: Date.now() - started,
        },
      };
    }

    if (toolCall.name === 'get_weak_formulas') {
      const chapterFilter = String(toolCall.arguments.chapterCode ?? 'ALL').trim().toUpperCase();
      const limit = Math.max(1, Math.min(15, Number(toolCall.arguments.limit ?? 10) || 10));
      const allFormulas = buildMasterFormulaCatalog(ctx.chapters);

      const weak = allFormulas
        .filter((f) => {
          if (chapterFilter && chapterFilter !== 'ALL' && f.chapterCode !== chapterFilter) {
            return false;
          }
          const level = getMasteryLevel(ctx.formulaMastery, f.id);
          return level !== 'mastered';
        })
        .sort((a, b) => {
          const la = getMasteryLevel(ctx.formulaMastery, a.id);
          const lb = getMasteryLevel(ctx.formulaMastery, b.id);
          // Prioritize shaky over unseen
          if (la !== lb) return la === 'shaky' ? -1 : 1;
          return a.chapterOrder - b.chapterOrder;
        })
        .slice(0, limit);

      if (weak.length === 0) {
        return {
          trace: {
            id: toolCall.id,
            name: toolCall.name,
            label,
            arguments: toolCall.arguments,
            summary: '当前范围公式均已标记牢记',
            output: `范围 ${chapterFilter} 内所有公式均已标记为牢记，可挑选跨章综合计算题加深稳固。`,
            ok: true,
            durationMs: Date.now() - started,
          },
        };
      }

      const output = weak
        .map((f, idx) => {
          const level = getMasteryLevel(ctx.formulaMastery, f.id);
          const tag = level === 'shaky' ? '待巩固' : '未背';
          return `${idx + 1}. [${f.chapterCode} · ${tag}] ${f.title} (${f.unitId})\n   公式：${f.formula}\n   含义/条件：${f.plainRead}`;
        })
        .join('\n\n');

      return {
        trace: {
          id: toolCall.id,
          name: toolCall.name,
          label,
          arguments: toolCall.arguments,
          summary: `筛选出 ${weak.length} 条待巩固/未背公式`,
          output,
          ok: true,
          durationMs: Date.now() - started,
        },
      };
    }

    if (toolCall.name === 'search_teacher_bank') {
      const progress = ctx.teacherBankProgress ?? {};
      const rawChapter = String(toolCall.arguments.chapterCode ?? 'ALL').trim().toUpperCase();
      const chapterCode =
        rawChapter && rawChapter !== 'ALL' && rawChapter in TEACHER_CHAPTER_META
          ? (rawChapter as TeacherChapterCode)
          : 'ALL';
      const rawCategory = String(toolCall.arguments.category ?? 'ALL').trim().toLowerCase();
      const category =
        rawCategory && rawCategory !== 'all' && rawCategory in TEACHER_CATEGORY_META
          ? (rawCategory as TeacherQuestionCategory)
          : 'ALL';
      const query = String(toolCall.arguments.query ?? '').trim();
      const onlyUnmastered = toolCall.arguments.onlyUnmastered !== false;
      const limit = Math.max(1, Math.min(12, Number(toolCall.arguments.limit ?? 6) || 6));

      let matches = filterTeacherQuestions(TEACHER_QUESTIONS, progress, {
        chapterCode,
        category,
        query,
      });

      if (onlyUnmastered) {
        const unmastered = matches.filter((q) => getQuestionStatus(progress, q.id) !== 'mastered');
        if (unmastered.length > 0) matches = unmastered;
      }

      const shown = matches.slice(0, limit);
      const output =
        shown.length > 0
          ? [
              `共匹配 ${matches.length} 道老师精校题（以下展示前 ${shown.length} 道，可调用 pick_teacher_question 传入 questionNumber 直接渲染出题卡）：`,
              ...shown.map((q) => {
                const st = getQuestionStatus(progress, q.id);
                const statusLabel = st === 'mastered' ? '已掌握' : st === 'review' ? '待巩固' : '未做';
                const catLabel = TEACHER_CATEGORY_META[q.category]?.label ?? q.category;
                const promptSnippet = q.prompt.replace(/\s+/g, ' ').slice(0, 180);
                const answerSnippet = q.answer.replace(/\s+/g, ' ').slice(0, 180);
                return `- Q${q.number} [${q.chapterCode} · ${catLabel} · ${statusLabel}]${q.hasMath ? ' [含公式]' : ''}${q.tags.length > 0 ? ` (${q.tags.slice(0, 3).join('/')})` : ''}\n  题干：${promptSnippet}${q.prompt.length > 180 ? '…' : ''}\n  参考解答摘要：${answerSnippet}${q.answer.length > 180 ? '…' : ''}`;
              }),
            ].join('\n\n')
          : `在老师 1044 精校题库中未匹配到符合条件（chapterCode=${chapterCode}, category=${category}, query="${query}"）的题目，建议放宽筛选条件重试。`;

      return {
        trace: {
          id: toolCall.id,
          name: toolCall.name,
          label,
          arguments: toolCall.arguments,
          summary: `检索老师题库命中 ${matches.length} 题（展示 ${shown.length} 题）`,
          output,
          ok: true,
          durationMs: Date.now() - started,
        },
      };
    }

    if (toolCall.name === 'pick_teacher_question') {
      const progress = ctx.teacherBankProgress ?? {};
      const rawNum =
        toolCall.arguments.questionNumber ??
        toolCall.arguments.number ??
        toolCall.arguments.questionId ??
        toolCall.arguments.id;
      let parsedNum: number | undefined;
      if (typeof rawNum === 'number' && Number.isFinite(rawNum)) {
        parsedNum = Math.round(rawNum);
      } else if (typeof rawNum === 'string' && rawNum.trim()) {
        const m = rawNum.trim().match(/(?:^|[^0-9])(\d{1,4})$/i);
        if (m) parsedNum = Number(m[1]);
      }

      let picked = parsedNum !== undefined ? TEACHER_QUESTION_BY_NUMBER.get(parsedNum) ?? null : null;

      if (!picked) {
        const rawChapter = String(toolCall.arguments.chapterCode ?? 'ALL').trim().toUpperCase();
        const chapterCode =
          rawChapter && rawChapter !== 'ALL' && rawChapter in TEACHER_CHAPTER_META
            ? (rawChapter as TeacherChapterCode)
            : 'ALL';
        const rawCategory = String(toolCall.arguments.category ?? 'ALL').trim().toLowerCase();
        const category =
          rawCategory && rawCategory !== 'all' && rawCategory in TEACHER_CATEGORY_META
            ? (rawCategory as TeacherQuestionCategory)
            : 'ALL';
        const query = String(toolCall.arguments.query ?? '').trim();
        const onlyUnmastered = toolCall.arguments.onlyUnmastered !== false;
        const excludeNumbers = Array.isArray(toolCall.arguments.excludeNumbers)
          ? toolCall.arguments.excludeNumbers
              .map((v) => Number(v))
              .filter((v) => Number.isFinite(v))
          : [];
        const seed =
          toolCall.arguments.seed !== undefined && Number.isFinite(Number(toolCall.arguments.seed))
            ? Number(toolCall.arguments.seed)
            : undefined;

        picked =
          pickTeacherQuestionCandidate(TEACHER_QUESTIONS, progress, {
            chapterCode,
            category,
            query,
            onlyUnmastered,
            excludeNumbers,
            seed,
          }) ??
          pickTeacherQuestionCandidate(TEACHER_QUESTIONS, progress, {
            chapterCode,
            category,
            onlyUnmastered: false,
            excludeNumbers,
            seed,
          });
      }

      if (!picked) {
        return {
          trace: {
            id: toolCall.id,
            name: toolCall.name,
            label,
            arguments: toolCall.arguments,
            summary: '未在老师题库中找到匹配原题',
            output: '未找到符合条件的老师题库原题，请放宽章节/题型筛选或改用 create_practice_quiz。',
            ok: false,
            durationMs: Date.now() - started,
          },
        };
      }

      const chapterMeta = TEACHER_CHAPTER_META[picked.chapterCode];
      const catMeta = TEACHER_CATEGORY_META[picked.category];
      const matchedCourseChapter =
        ctx.chapters.find((c) => c.id === chapterMeta?.courseChapterId) ??
        ctx.chapters.find((c) => c.code.toUpperCase() === picked!.chapterCode);

      const emittedQuiz: AgentQuizPayload = {
        id: `teacher-quiz-q${picked.number}-${Date.now()}`,
        kind: 'short',
        chapterCode: picked.chapterCode,
        chapterId: matchedCourseChapter?.id,
        unitId: matchedCourseChapter?.units[0]?.id,
        title: `老师题库 Q${picked.number} · ${catMeta?.label ?? picked.category}`,
        sourceLabel: `老师 1044 精校题库 · Q${picked.number}`,
        teacherQuestionNumber: picked.number,
        prompt: picked.prompt,
        referenceAnswer: picked.answer,
        hint:
          picked.tags.length > 0
            ? `关联考点：${picked.tags.join(' / ')}（章节：${picked.chapterCode} ${chapterMeta?.title ?? ''}）`
            : `所属模块：${picked.chapterCode} ${chapterMeta?.title ?? ''}`,
        explanation: picked.answer,
      };

      return {
        emittedQuiz,
        trace: {
          id: toolCall.id,
          name: toolCall.name,
          label,
          arguments: toolCall.arguments,
          summary: `已抽取 Q${picked.number} [${picked.chapterCode} · ${catMeta?.label ?? picked.category}]（含完整题干与解答）`,
          output: [
            `已将老师 1044 精校题库原题 Q${picked.number}（${picked.chapterCode} ${chapterMeta?.title ?? ''} · ${catMeta?.label ?? picked.category}）直接渲染为下方可作答卡片。`,
            `【完整原题题干】\n${picked.prompt}`,
            `【精校参考解答（仅供导师审题引导、核对与批改用，学生作答前切勿剧透）】\n${picked.answer}`,
            '请基于以上完整题干与参考解答，用简短中文给出审题引导或核心切入点，切勿在学生作答前泄露参考解答！',
          ].join('\n\n'),
          ok: true,
          durationMs: Date.now() - started,
        },
      };
    }

    if (toolCall.name === 'update_learner_memory') {
      const toList = (val: unknown): string[] | undefined =>
        Array.isArray(val)
          ? val.map((item) => String(item ?? '').trim()).filter(Boolean)
          : undefined;

      const mode =
        String(toolCall.arguments.mode ?? 'merge').trim().toLowerCase() === 'replace'
          ? 'replace'
          : 'merge';

      const progressSummary =
        typeof toolCall.arguments.progressSummary === 'string'
          ? toolCall.arguments.progressSummary.trim()
          : undefined;
      const knownPoints = toList(toolCall.arguments.knownPoints);
      const weakPoints = toList(toolCall.arguments.weakPoints);
      const unlearnedPoints = toList(toolCall.arguments.unlearnedPoints);
      const studyRecommendations = toList(toolCall.arguments.studyRecommendations);
      const removeKnownPoints = toList(toolCall.arguments.removeKnownPoints);
      const removeWeakPoints = toList(toolCall.arguments.removeWeakPoints);
      const removeUnlearnedPoints = toList(toolCall.arguments.removeUnlearnedPoints);

      const hasExplicitFields = Boolean(
        progressSummary ||
          (knownPoints && knownPoints.length > 0) ||
          (weakPoints && weakPoints.length > 0) ||
          (unlearnedPoints && unlearnedPoints.length > 0) ||
          (studyRecommendations && studyRecommendations.length > 0) ||
          (removeKnownPoints && removeKnownPoints.length > 0) ||
          (removeWeakPoints && removeWeakPoints.length > 0) ||
          (removeUnlearnedPoints && removeUnlearnedPoints.length > 0),
      );

      const baseline = buildDeterministicLearnerProfile(ctx, ctx.learnerProfile ?? null, nowMs);
      const updatedLearnerProfile = hasExplicitFields
        ? mergeLearnerProfile(
            ctx.learnerProfile ?? null,
            {
              progressSummary: progressSummary || baseline.progressSummary,
              knownPoints,
              weakPoints,
              unlearnedPoints,
              studyRecommendations,
              removeKnownPoints,
              removeWeakPoints,
              removeUnlearnedPoints,
            },
            { mode, source: 'agent', now: nowMs },
          )
        : { ...baseline, source: 'agent' as const };

      return {
        updatedLearnerProfile,
        trace: {
          id: toolCall.id,
          name: toolCall.name,
          label,
          arguments: toolCall.arguments,
          summary: `已写入长期学情画像 v${updatedLearnerProfile.version}（已知 ${updatedLearnerProfile.knownPoints.length} · 薄弱 ${updatedLearnerProfile.weakPoints.length} · 未学 ${updatedLearnerProfile.unlearnedPoints.length}）`,
          output: `跨会话长期学情画像已更新并持久化：\n\n${serializeLearnerProfileForPrompt(updatedLearnerProfile)}`,
          ok: true,
          durationMs: Date.now() - started,
        },
      };
    }

    if (toolCall.name === 'update_blackboard') {
      const rawMode = String(toolCall.arguments.mode ?? 'replace').trim().toLowerCase();
      const mode: 'replace' | 'append' | 'clear' =
        rawMode === 'append' || rawMode === 'clear' ? rawMode : 'replace';
      const title =
        typeof toolCall.arguments.title === 'string' ? toolCall.arguments.title : undefined;
      const content =
        typeof toolCall.arguments.content === 'string' ? toolCall.arguments.content : undefined;

      const updatedBlackboard = applyBlackboardUpdate(
        ctx.blackboard ?? null,
        { mode, title, content },
        nowMs,
      );

      if (mode === 'clear') {
        return {
          blackboardUpdated: true,
          updatedBlackboard: null,
          trace: {
            id: toolCall.id,
            name: toolCall.name,
            label,
            arguments: toolCall.arguments,
            summary: '已清空 AI 导师黑板',
            output: 'AI 导师黑板已清空。',
            ok: true,
            durationMs: Date.now() - started,
          },
        };
      }

      if (!updatedBlackboard) {
        return {
          trace: {
            id: toolCall.id,
            name: toolCall.name,
            label,
            arguments: toolCall.arguments,
            summary: '黑板内容为空，未更新',
            output: 'update_blackboard 参数错误：非 clear 模式下必须提供非空的 content 板书内容。',
            ok: false,
            durationMs: Date.now() - started,
          },
        };
      }

      return {
        blackboardUpdated: true,
        updatedBlackboard,
        trace: {
          id: toolCall.id,
          name: toolCall.name,
          label,
          arguments: toolCall.arguments,
          summary: `已${mode === 'append' ? '追加' : '更新'}黑板「${updatedBlackboard.title}」(v${updatedBlackboard.version})`,
          output: `已将关键板书写入对话上方的可折叠「AI 导师黑板」（${updatedBlackboard.title} · v${updatedBlackboard.version}），学生可随时查看。本轮及后续回复中无需重复背诵黑板上的已有结论，直接引用即可。`,
          ok: true,
          durationMs: Date.now() - started,
        },
      };
    }

    if (toolCall.name === 'create_practice_quiz') {
      const quiz = normalizeQuizPayload(toolCall.arguments, ctx.chapters);
      if (!quiz.prompt) {
        return {
          trace: {
            id: toolCall.id,
            name: toolCall.name,
            label,
            arguments: toolCall.arguments,
            summary: '题目缺少题干，生成失败',
            output: 'create_practice_quiz 参数错误：必须提供非空的 prompt 题干。',
            ok: false,
            durationMs: Date.now() - started,
          },
        };
      }

      return {
        emittedQuiz: quiz,
        trace: {
          id: toolCall.id,
          name: toolCall.name,
          label,
          arguments: toolCall.arguments,
          summary: `已生成 [${quiz.chapterCode}] ${quiz.title}（${quiz.kind === 'choice' ? '单选' : quiz.kind === 'multi' ? '多选' : quiz.kind === 'numeric' ? '数值计算' : '概念简答'}）`,
          output: `互动题目已创建并将在你的本轮回复下方直接展示给学生作答。请用简短鼓励语引导学生先尝试作答（不要剧透标准答案！）。`,
          ok: true,
          durationMs: Date.now() - started,
        },
      };
    }

    if (toolCall.name === 'render_plot' || toolCall.name === 'interactive_widget') {
      const plot = normalizePlotPayload(toolCall.arguments);
      if (!plot) {
        return {
          trace: {
            id: toolCall.id,
            name: toolCall.name,
            label,
            arguments: toolCall.arguments,
            summary: '绘图配置无效，未渲染',
            output: `${toolCall.name} 参数错误：请提供有效的 panels（至少含 1 条 line/stem/impulse 图元）或内置 preset（sampling_aliasing / pulse_sinc_scaling / rotating_phasors）。`,
            ok: false,
            durationMs: Date.now() - started,
          },
        };
      }

      const traceKinds = Array.from(
        new Set(plot.panels.flatMap((p) => p.traces.map((t) => t.type))),
      ).join('/');
      const sliderCount = plot.sliders?.length ?? 0;
      const summary = plot.preset
        ? `已生成交互实验「${plot.title}」（预设 ${plot.preset}，${sliderCount} 个滑块）`
        : `已渲染「${plot.title}」（${plot.panels.length} 面板 · ${traceKinds}${sliderCount > 0 ? ` · ${sliderCount} 滑块` : ''}）`;

      return {
        emittedPlot: plot,
        trace: {
          id: toolCall.id,
          name: toolCall.name,
          label,
          arguments: toolCall.arguments,
          summary,
          output: `已在对话中渲染声明式矢量图「${plot.title}」（共 ${plot.panels.length} 个面板${sliderCount > 0 ? `，含 ${sliderCount} 个实时参数滑块` : ''}）。请结合图形直观特征向学生讲解核心物理/数学直觉。`,
          ok: true,
          durationMs: Date.now() - started,
        },
      };
    }

    if (toolCall.name === 'run_python') {
      const code = String(toolCall.arguments.code ?? '').trim();
      const title =
        typeof toolCall.arguments.title === 'string' && toolCall.arguments.title.trim()
          ? toolCall.arguments.title.trim()
          : 'Python 数值验算';
      const purpose =
        typeof toolCall.arguments.purpose === 'string' && toolCall.arguments.purpose.trim()
          ? toolCall.arguments.purpose.trim()
          : undefined;
      const pyRes = runLocalMathFallback(code, { title, purpose });
      const combinedOut = [
        pyRes.stdout ? `stdout:\n${pyRes.stdout}` : '',
        pyRes.resultText ? `result: ${pyRes.resultText}` : '',
        pyRes.stderr ? `stderr:\n${pyRes.stderr}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      return {
        emittedPythonRun: pyRes,
        trace: {
          id: toolCall.id,
          name: toolCall.name,
          label,
          arguments: toolCall.arguments,
          summary: pyRes.ok
            ? `验算完成（${pyRes.engine} · ${pyRes.durationMs}ms）`
            : `验算执行异常（${pyRes.stderr?.slice(0, 60) ?? '未知错误'}）`,
          output:
            combinedOut ||
            (pyRes.ok ? '脚本执行完成（无打印输出）。' : '脚本执行失败。'),
          ok: pyRes.ok,
          durationMs: Date.now() - started,
        },
      };
    }

    if (toolCall.name === 'render_diagram') {
      const diagram = normalizeDiagramPayload(toolCall.arguments);
      if (!diagram) {
        return {
          trace: {
            id: toolCall.id,
            name: toolCall.name,
            label,
            arguments: toolCall.arguments,
            summary: 'Mermaid 代码为空，未渲染',
            output: 'render_diagram 参数错误：必须提供非空的 code（合法 Mermaid 语法）。',
            ok: false,
            durationMs: Date.now() - started,
          },
        };
      }

      return {
        emittedDiagram: diagram,
        trace: {
          id: toolCall.id,
          name: toolCall.name,
          label,
          arguments: toolCall.arguments,
          summary: `已渲染结构图「${diagram.title}」${diagram.diagramType ? `（${diagram.diagramType}）` : ''}`,
          output: `已在对话中渲染 Mermaid 结构图「${diagram.title}」。请结合图示节点与箭头关系向学生点明核心定理或编码步骤。`,
          ok: true,
          durationMs: Date.now() - started,
        },
      };
    }

    if (toolCall.name === 'annotate_image') {
      const { payload, error } = normalizeAnnotatedImagePayload(
        toolCall.arguments,
        ctx.sessionImages ?? [],
      );
      if (!payload) {
        return {
          trace: {
            id: toolCall.id,
            name: toolCall.name,
            label,
            arguments: toolCall.arguments,
            summary: '手写图批注失败',
            output: error ?? 'annotate_image 参数不合法。',
            ok: false,
            durationMs: Date.now() - started,
          },
        };
      }

      return {
        emittedAnnotatedImage: payload,
        trace: {
          id: toolCall.id,
          name: toolCall.name,
          label,
          arguments: toolCall.arguments,
          summary: `已在「${payload.imageName}」叠加 ${payload.annotations.length} 处框选批注`,
          output: `已在原图「${payload.imageName}」上渲染 ${payload.annotations.length} 个带编号的坐标批注框（${payload.annotations.map((a) => `#${a.index} ${a.label}`).join('；')}）。请用简明文字补充总体订正建议。`,
          ok: true,
          durationMs: Date.now() - started,
        },
      };
    }

    return {
      trace: {
        id: toolCall.id,
        name: toolCall.name,
        label,
        arguments: toolCall.arguments,
        summary: `未知工具 ${toolCall.name}`,
        output: `工具 ${toolCall.name} 未注册。`,
        ok: false,
        durationMs: Date.now() - started,
      },
    };
  } catch (err) {
    return {
      trace: {
        id: toolCall.id,
        name: toolCall.name,
        label,
        arguments: toolCall.arguments,
        summary: '工具执行异常',
        output: err instanceof Error ? err.message : String(err),
        ok: false,
        durationMs: Date.now() - started,
      },
    };
  }
}

/**
 * Async tool runner used by the browser ReAct loop so `run_python` executes
 * in the real browser-side Pyodide WebAssembly runtime (with graceful local fallback).
 */
export async function executeAgentToolAsync(
  toolCall: AgentToolCall,
  ctx: AgentToolContext,
  options?: { preferLocalPython?: boolean },
): Promise<AgentToolExecutionOutcome> {
  if (toolCall.name !== 'run_python') {
    return executeAgentTool(toolCall, ctx);
  }

  const started = Date.now();
  const label = TOOL_LABELS[toolCall.name] ?? toolCall.name;
  const code = String(toolCall.arguments.code ?? '').trim();
  const title =
    typeof toolCall.arguments.title === 'string' && toolCall.arguments.title.trim()
      ? toolCall.arguments.title.trim()
      : 'Python 数值验算';
  const purpose =
    typeof toolCall.arguments.purpose === 'string' && toolCall.arguments.purpose.trim()
      ? toolCall.arguments.purpose.trim()
      : undefined;

  const pyRes = await runPythonInBrowser(code, {
    title,
    purpose,
    preferLocalOnly: options?.preferLocalPython,
  });

  const combinedOut = [
    pyRes.stdout ? `stdout:\n${pyRes.stdout}` : '',
    pyRes.resultText ? `result: ${pyRes.resultText}` : '',
    pyRes.stderr ? `stderr:\n${pyRes.stderr}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    emittedPythonRun: pyRes,
    trace: {
      id: toolCall.id,
      name: toolCall.name,
      label,
      arguments: toolCall.arguments,
      summary: pyRes.ok
        ? `验算完成（${pyRes.engine === 'pyodide' ? 'Pyodide' : '本地数值引擎'} · ${pyRes.durationMs}ms）`
        : `验算执行异常（${pyRes.stderr?.slice(0, 60) ?? '未知错误'}）`,
      output:
        combinedOut || (pyRes.ok ? '脚本执行完成（无打印输出）。' : '脚本执行失败。'),
      ok: pyRes.ok,
      durationMs: Date.now() - started,
    },
  };
}

/**
 * Immediately grade interactive choice / multi / numeric quizzes locally;
 * short-answer conceptual questions are marked submitted for Agent critique.
 */
export function gradeAgentQuiz(
  quiz: AgentQuizPayload,
  response: { selectedOptionIds?: string[]; textAnswer?: string },
): { correct?: boolean; feedback: string } {
  if (quiz.kind === 'choice' || quiz.kind === 'multi') {
    const selected = Array.from(
      new Set((response.selectedOptionIds ?? []).map((s) => s.trim().toUpperCase())),
    ).sort();
    if (selected.length === 0) {
      return { correct: false, feedback: '请先选择选项后再核对。' };
    }
    const expected = Array.from(
      new Set((quiz.correctOptionIds ?? []).map((s) => s.trim().toUpperCase())),
    ).sort();
    if (expected.length === 0) {
      return {
        correct: undefined,
        feedback: '已记录你的选项，可发送给 Agent 导师进行逐项点评。',
      };
    }
    const ok =
      selected.length === expected.length && selected.every((id, i) => id === expected[i]);
    return {
      correct: ok,
      feedback: ok
        ? '回答正确！你可以让 Agent 导师进一步追问变形题或进入下一考点。'
        : `回答有偏差（你选了 ${selected.join('、')}，标准答案为 ${expected.join('、')}），建议把作答发给 Agent 导师定位盲区。`,
    };
  }

  if (quiz.kind === 'numeric') {
    const raw = (response.textAnswer ?? '').trim();
    if (!raw) {
      return { correct: false, feedback: '请输入数值（支持小数、分数或百分数，如 1.5、3/4、25%）。' };
    }
    const parsed = parseNumericInput(raw);
    if (parsed === null) {
      return {
        correct: false,
        feedback: '输入格式无法解析为数值，请填写纯数字、小数或分数（如 1.5、3/2）。',
      };
    }
    if (quiz.acceptedNumber === undefined) {
      return {
        correct: undefined,
        feedback: `已记录数值 ${parsed}，可发送给 Agent 导师核对计算过程。`,
      };
    }
    const tol = quiz.tolerance ?? 0.02;
    const ok = Math.abs(parsed - quiz.acceptedNumber) <= tol + 1e-9;
    return {
      correct: ok,
      feedback: ok
        ? `计算正确（${parsed} 命中目标值 ${quiz.acceptedNumber}）！`
        : `计算偏差：你的结果是 ${Number(parsed.toFixed(4))}，参考值为 ${quiz.acceptedNumber}。可以把思路发给 Agent 导师帮你查错。`,
    };
  }

  // short answer
  const text = (response.textAnswer ?? '').trim();
  if (!text) {
    return { correct: undefined, feedback: '请先写出你的核心推导或要点，再提交给 Agent 导师点评。' };
  }
  return {
    correct: undefined,
    feedback: '已记录你的简答思路，点击下方按钮发给 Agent 导师进行苏格拉底式点评。',
  };
}
