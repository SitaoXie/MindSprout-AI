import type { Chapter, LearningState } from '../types/learning';
import type { FormulaMasteryMap } from '../types/formula';
import type { ExamPaperRecord } from '../types/exam';
import type {
  TeacherBankProgressMap,
  TeacherChapterCode,
  TeacherQuestionCategory,
} from '../types/teacherBank';
import type {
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

export interface AgentToolContext {
  chapters: Chapter[];
  learningState: LearningState;
  formulaMastery: FormulaMasteryMap;
  examRecords: Record<string, ExamPaperRecord>;
  teacherBankProgress?: TeacherBankProgressMap;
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
      '从老师 1,044 道精校练习题库中直接抽取 1 道原题（支持指定题号 questionNumber，或按章节/题型/关键词智能挑题）并在对话下方渲染成可作答的互动题卡片（已内置校对版公式答案与解析）。',
    parameters:
      '{"questionNumber?":534,"chapterCode?":"U01-U10|BIO|CROSS|ALL","category?":"concept|derivation|calculation|design|case|essay|frontier|ALL","query?":"可选关键词","onlyUnmastered?":true,"excludeNumbers?":[1,2]}',
  },
  {
    name: 'create_practice_quiz',
    label: '生成互动教学题目',
    description:
      '在对话中直接渲染一张可交互作答的练习题卡片（支持 choice 单选、multi 多选、numeric 数值计算、short 简答推导）。每次教学互动最多出 1 道靶向题。',
    parameters:
      '{"kind":"choice|multi|numeric|short","chapterCode":"U01","unitId?":"ch01-u1","title":"短标题","prompt":"完整题干(支持LaTeX)","options?":[{"id":"A","text":"..."}],"correctOptionIds?":["A"],"acceptedNumber?":2.5,"tolerance?":0.02,"unitLabel?":"bits","referenceAnswer":"标准答案","hint?":"提示","explanation":"完整解析"}',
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

      const output = [
        `【全局进度】已完成微单元 ${completedUnits}/${totalUnits}；活跃错题 ${activeMistakes.length} 道（已攻克 ${masteredMistakes.length} 道）；到期遗忘曲线卡 ${dueCards.length} 张。`,
        `【公式串记】共 ${formulaStats.total} 条：已牢记 ${formulaStats.mastered} (${formulaStats.masteredPct}%)，待巩固 ${formulaStats.shaky}，未背 ${formulaStats.unseen}。`,
        `【老师 1044 精校题库】共 ${teacherStats.total} 题（含公式 ${teacherStats.withMath} 题）：已掌握 ${teacherStats.mastered}，待巩固 ${teacherStats.review}，收藏 ${teacherStats.bookmarked}；可随时用 search_teacher_bank / pick_teacher_question 抽原题。`,
        `【各章状态】\n${chapterBreakdown.join('\n')}`,
        examSummaries.length > 0
          ? `【半开卷刷卷记录】\n${examSummaries.slice(0, 6).join('\n')}`
          : '【半开卷刷卷记录】暂无交卷记录。',
        recs.length > 0
          ? `【认知边界优先推荐】\n${recs
              .map((r, i) => `${i + 1}. [${r.chapterCode}] ${r.title} (${r.unitId}) — ${r.reason}`)
              .join('\n')}`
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
                const promptSnippet = q.prompt.replace(/\s+/g, ' ').slice(0, 150);
                return `- Q${q.number} [${q.chapterCode} · ${catLabel} · ${statusLabel}]${q.hasMath ? ' [含公式]' : ''}${q.tags.length > 0 ? ` (${q.tags.slice(0, 3).join('/')})` : ''}\n  题干：${promptSnippet}${q.prompt.length > 150 ? '…' : ''}`;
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
      const rawNum = toolCall.arguments.questionNumber ?? toolCall.arguments.number;
      let parsedNum: number | undefined;
      if (typeof rawNum === 'number' && Number.isFinite(rawNum)) {
        parsedNum = Math.round(rawNum);
      } else if (typeof rawNum === 'string' && rawNum.trim()) {
        const m = rawNum.trim().match(/^q?#?(\d{1,4})$/i);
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
          summary: `已抽取 Q${picked.number} [${picked.chapterCode} · ${catMeta?.label ?? picked.category}]`,
          output: `已将老师 1044 精校题库原题 Q${picked.number}（${picked.chapterCode} ${chapterMeta?.title ?? ''} · ${catMeta?.label ?? picked.category}）直接渲染为下方可作答卡片（内置精校版参考答案与公式）。请用简短审题引导提示学生思考核心切入点，切勿剧透参考答案！`,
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
