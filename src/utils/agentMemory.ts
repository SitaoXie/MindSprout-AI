import type { ChatMessageInput } from './aiClient';
import type { ImageAttachment } from '../types/learning';
import type {
  AgentAnnotatedImagePayload,
  AgentBlackboard,
  AgentContextBudget,
  AgentDiagramPayload,
  AgentLearnerProfile,
  AgentMemorySummary,
  AgentMessage,
  AgentPlotPayload,
  AgentPythonResult,
  AgentQuizPayload,
  AgentSession,
  AgentToolTrace,
} from '../types/agent';
import {
  buildDeterministicLearnerProfile,
  serializeLearnerProfileForPrompt,
} from './learnerProfile';
import { serializeBlackboardForPrompt } from './blackboard';
import {
  AGENT_TOOL_DEFINITIONS,
  executeAgentTool,
  parseLenientJsonObject,
  stripSimulatedToolCallLines,
  type AgentToolContext,
} from './agentTools';
import {
  formatAttachmentsForPrompt,
  formatFileSize,
  type FileAttachment,
} from './fileAttachments';
import { TEACHER_QUESTION_BY_NUMBER } from './teacherBank';

export const AGENT_SESSIONS_STORAGE_KEY = 'infosci_agent_sessions_v1';
export const CURRENT_AGENT_CAPABILITIES_VERSION = 5;
export const MIN_COMPACT_ROUNDS = 2;
export const DEFAULT_COMPACT_THRESHOLD_ROUNDS = 20;
export const DEFAULT_KEEP_RECENT_ROUNDS = 6;
export const DEFAULT_COMPACT_THRESHOLD_MESSAGES = DEFAULT_COMPACT_THRESHOLD_ROUNDS * 2;
export const DEFAULT_KEEP_RECENT_MESSAGES = DEFAULT_KEEP_RECENT_ROUNDS * 2;

export function clampCompactionRounds(
  requestedThresholdRounds: number,
  requestedKeepRecentRounds: number,
): {
  thresholdRounds: number;
  keepRecentRounds: number;
  thresholdMessages: number;
  keepRecentMessages: number;
} {
  const safeThreshold = Number.isFinite(requestedThresholdRounds)
    ? Math.round(requestedThresholdRounds)
    : DEFAULT_COMPACT_THRESHOLD_ROUNDS;
  const thresholdRounds = Math.max(MIN_COMPACT_ROUNDS, safeThreshold);

  const safeKeep = Number.isFinite(requestedKeepRecentRounds)
    ? Math.round(requestedKeepRecentRounds)
    : DEFAULT_KEEP_RECENT_ROUNDS;
  const keepRecentRounds = Math.max(1, Math.min(thresholdRounds - 1, safeKeep));

  return {
    thresholdRounds,
    keepRecentRounds,
    thresholdMessages: thresholdRounds * 2,
    keepRecentMessages: keepRecentRounds * 2,
  };
}

export function updateSessionCompactionSettings(
  session: AgentSession,
  patch: { thresholdRounds?: number; keepRecentRounds?: number },
): AgentSession {
  const currentThresholdRounds = Math.max(
    MIN_COMPACT_ROUNDS,
    Math.round((session.compactThresholdMessages || DEFAULT_COMPACT_THRESHOLD_MESSAGES) / 2),
  );
  const currentKeepRounds = Math.max(
    1,
    Math.round((session.keepRecentMessages || DEFAULT_KEEP_RECENT_MESSAGES) / 2),
  );
  const clamped = clampCompactionRounds(
    patch.thresholdRounds ?? currentThresholdRounds,
    patch.keepRecentRounds ?? currentKeepRounds,
  );
  return {
    ...session,
    compactThresholdMessages: clamped.thresholdMessages,
    keepRecentMessages: clamped.keepRecentMessages,
    updatedAt: Date.now(),
  };
}

export function createAgentSession(title = '全局诊断与对话教学'): AgentSession {
  const now = Date.now();
  return {
    id: `agent-sess-${now}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    createdAt: now,
    updatedAt: now,
    messages: [],
    memorySummary: null,
    blackboard: null,
    summarizedThroughIndex: 0,
    autoCompact: true,
    compactThresholdMessages: DEFAULT_COMPACT_THRESHOLD_MESSAGES,
    keepRecentMessages: DEFAULT_KEEP_RECENT_MESSAGES,
    capabilitiesVersion: CURRENT_AGENT_CAPABILITIES_VERSION,
    pendingCapabilitySync: false,
  };
}

function backfillTeacherQuizIfNeeded(quiz: AgentQuizPayload): { quiz: AgentQuizPayload; changed: boolean } {
  let num = quiz.teacherQuestionNumber;
  if (typeof num !== 'number') {
    const m = `${quiz.sourceLabel ?? ''} ${quiz.title ?? ''}`.match(/\bQ(\d{1,4})\b/i);
    if (m) num = Number(m[1]);
  }
  if (typeof num !== 'number' || !Number.isFinite(num)) {
    return { quiz, changed: false };
  }
  const source = TEACHER_QUESTION_BY_NUMBER.get(num);
  if (!source) return { quiz, changed: false };

  const needsPrompt = !quiz.prompt || quiz.prompt.length < source.prompt.length;
  const needsAnswer = !quiz.referenceAnswer || quiz.referenceAnswer.length < source.answer.length;
  const needsNum = quiz.teacherQuestionNumber !== num;
  if (!needsPrompt && !needsAnswer && !needsNum) {
    return { quiz, changed: false };
  }
  return {
    quiz: {
      ...quiz,
      teacherQuestionNumber: num,
      prompt: needsPrompt ? source.prompt : quiz.prompt,
      referenceAnswer: needsAnswer ? source.answer : quiz.referenceAnswer,
      explanation:
        !quiz.explanation || quiz.explanation.length < source.answer.length
          ? source.answer
          : quiz.explanation,
    },
    changed: true,
  };
}

/**
 * Automatically migrates legacy saved AgentSession records to the latest AI Tutor schema:
 * - Upgrades legacy tight compaction thresholds (<20 rounds) to the relaxed default while preserving larger custom values
 * - Initializes the collapsible blackboard slot (`blackboard: null`)
 * - Backfills full Teacher 1,044 Bank question & proofread solution text on older quiz cards
 * - Marks non-empty legacy sessions with `pendingCapabilitySync: true` so the next turn actively breaks old-prompt inertia
 */
export function migrateAgentSession(raw: AgentSession): {
  session: AgentSession;
  migrated: boolean;
} {
  const prevVersion =
    typeof raw.capabilitiesVersion === 'number' && Number.isFinite(raw.capabilitiesVersion)
      ? raw.capabilitiesVersion
      : 1;
  const isLegacy = prevVersion < CURRENT_AGENT_CAPABILITIES_VERSION;

  let messagesChanged = false;
  const normalizedMessages = raw.messages.map((m) => {
    let nextQuiz = m.quiz;
    if (m.quiz) {
      const bf = backfillTeacherQuizIfNeeded(m.quiz);
      if (bf.changed) {
        nextQuiz = bf.quiz;
        messagesChanged = true;
      }
    }
    if (m.isStreaming) {
      messagesChanged = true;
    }
    return {
      ...m,
      isStreaming: false,
      quiz: nextQuiz,
    };
  });

  const rawSummarized =
    typeof raw.summarizedThroughIndex === 'number' && Number.isFinite(raw.summarizedThroughIndex)
      ? Math.max(0, Math.min(normalizedMessages.length, Math.floor(raw.summarizedThroughIndex)))
      : 0;
  const needsSanitize =
    raw.summarizedThroughIndex !== rawSummarized ||
    raw.memorySummary === undefined ||
    typeof raw.autoCompact !== 'boolean';

  if (!isLegacy && !messagesChanged && raw.blackboard !== undefined && !needsSanitize) {
    return { session: raw, migrated: false };
  }

  let nextThreshold =
    Number.isFinite(raw.compactThresholdMessages) && raw.compactThresholdMessages > 0
      ? raw.compactThresholdMessages
      : DEFAULT_COMPACT_THRESHOLD_MESSAGES;
  let nextKeep =
    Number.isFinite(raw.keepRecentMessages) && raw.keepRecentMessages > 0
      ? raw.keepRecentMessages
      : DEFAULT_KEEP_RECENT_MESSAGES;

  if (isLegacy) {
    if (nextThreshold < DEFAULT_COMPACT_THRESHOLD_MESSAGES) {
      nextThreshold = DEFAULT_COMPACT_THRESHOLD_MESSAGES;
    }
    if (nextKeep < DEFAULT_KEEP_RECENT_MESSAGES) {
      nextKeep = Math.min(nextThreshold - 2, DEFAULT_KEEP_RECENT_MESSAGES);
    }
  }

  const clamped = clampCompactionRounds(Math.round(nextThreshold / 2), Math.round(nextKeep / 2));

  const upgraded: AgentSession = {
    ...raw,
    messages: normalizedMessages,
    memorySummary: raw.memorySummary ?? null,
    blackboard: raw.blackboard ?? null,
    summarizedThroughIndex: rawSummarized,
    autoCompact: typeof raw.autoCompact === 'boolean' ? raw.autoCompact : true,
    compactThresholdMessages: clamped.thresholdMessages,
    keepRecentMessages: clamped.keepRecentMessages,
    capabilitiesVersion: CURRENT_AGENT_CAPABILITIES_VERSION,
    pendingCapabilitySync:
      isLegacy && normalizedMessages.length > 0
        ? true
        : Boolean(raw.pendingCapabilitySync),
  };

  return {
    session: upgraded,
    migrated: isLegacy || messagesChanged || raw.blackboard === undefined || needsSanitize,
  };
}

/**
 * Rough token estimator calibrated for mixed Chinese + English + LaTeX math.
 */
export function estimateTextTokens(text: string): number {
  if (!text) return 0;
  let cjkCount = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code >= 0x4e00 && code <= 0x9fff) cjkCount += 1;
  }
  const otherCount = text.length - cjkCount;
  return Math.ceil(cjkCount * 0.72 + otherCount * 0.3);
}

export function serializeMemorySummaryForPrompt(summary: AgentMemorySummary): string {
  const lines: string[] = [
    `【长期教学记忆摘要 · v${summary.version}（已压缩 ${summary.compactedMessageCount} 条历史消息）】`,
  ];
  if (summary.coveredTopics.length > 0) {
    lines.push(`- 已覆盖知识点：${summary.coveredTopics.join('；')}`);
  }
  if (summary.masteredPoints.length > 0) {
    lines.push(`- 已确认掌握：${summary.masteredPoints.join('；')}`);
  }
  if (summary.weakPoints.length > 0) {
    lines.push(`- 暴露薄弱点/易错坑：${summary.weakPoints.join('；')}`);
  }
  if (summary.quizHistory.length > 0) {
    lines.push(`- 已出题与作答记录：${summary.quizHistory.join('；')}`);
  }
  if (summary.nextPlan) {
    lines.push(`- 下一步教学计划：${summary.nextPlan}`);
  }
  if (summary.narrative) {
    lines.push(`- 关键教学脉络：${summary.narrative}`);
  }
  return lines.join('\n');
}

function formatMessageForModel(msg: AgentMessage, includeRawTextAttachments = false): string {
  const parts: string[] = [];
  if (msg.content.trim()) {
    parts.push(
      msg.role === 'assistant' ? stripSimulatedToolCallLines(msg.content) : msg.content.trim(),
    );
  }
  if (msg.images && msg.images.length > 0) {
    parts.push(`[附带 ${msg.images.length} 张图片：${msg.images.map((i) => i.name).join('、')}]`);
  }
  if (msg.attachments && msg.attachments.length > 0) {
    if (includeRawTextAttachments) {
      const formatted = formatAttachmentsForPrompt(msg.attachments);
      if (formatted) parts.push(formatted);
    } else {
      parts.push(
        `[附带 ${msg.attachments.length} 个文件：${msg.attachments
          .map((a) => `${a.name}(${formatFileSize(a.sizeBytes)})`)
          .join('、')}]`,
      );
    }
  }
  if (msg.quiz) {
    const optStr =
      msg.quiz.options && msg.quiz.options.length > 0
        ? `\n选项：\n${msg.quiz.options.map((o) => `${o.id}. ${o.text}`).join('\n')}`
        : '';
    const refStr = msg.quiz.referenceAnswer
      ? `\n参考解答：${msg.quiz.referenceAnswer}`
      : '';
    const explStr =
      msg.quiz.explanation && msg.quiz.explanation.trim() !== msg.quiz.referenceAnswer.trim()
        ? `\n解析要点：${msg.quiz.explanation}`
        : '';
    parts.push(
      `[已出互动题：${msg.quiz.chapterCode} · ${msg.quiz.title}${msg.quiz.sourceLabel ? `（${msg.quiz.sourceLabel}）` : ''}\n完整题干：${msg.quiz.prompt}${optStr}${refStr}${explStr}]`,
    );
  }
  return parts.join('\n');
}

export function computeAgentContextBudget(session: AgentSession): AgentContextBudget {
  const safeIdx = Math.max(0, Math.min(session.summarizedThroughIndex, session.messages.length));
  const activeSlice = session.messages.slice(safeIdx);
  const activeChars = activeSlice.reduce(
    (sum, m) => sum + formatMessageForModel(m, true).length,
    0,
  );
  const estimatedActiveTokens = activeSlice.reduce(
    (sum, m) =>
      sum +
      estimateTextTokens(formatMessageForModel(m, true)) +
      (m.images?.length ?? 0) * 320 +
      (m.attachments?.filter((a) => a.kind === 'pdf').length ?? 0) * 800,
    0,
  );
  const summaryText = session.memorySummary
    ? serializeMemorySummaryForPrompt(session.memorySummary)
    : '';
  const summaryTokens = estimateTextTokens(summaryText);
  const systemBaseTokens = 620;

  const clamped = clampCompactionRounds(
    Math.round((session.compactThresholdMessages || DEFAULT_COMPACT_THRESHOLD_MESSAGES) / 2),
    Math.round((session.keepRecentMessages || DEFAULT_KEEP_RECENT_MESSAGES) / 2),
  );
  const thresholdMessages = clamped.thresholdMessages;
  const keepRecentMessages = clamped.keepRecentMessages;
  const thresholdChars = 0;

  const activeRounds = Math.floor(activeSlice.length / 2);
  const compactedRounds = Math.floor(safeIdx / 2);
  const msgRatio = activeSlice.length / thresholdMessages;
  const usagePct = Math.min(100, Math.round(msgRatio * 100));

  const canActuallyCompact = activeSlice.length > keepRecentMessages;
  const shouldCompact = canActuallyCompact && activeSlice.length >= thresholdMessages;

  return {
    totalMessages: session.messages.length,
    compactedMessages: safeIdx,
    activeMessages: activeSlice.length,
    activeRounds,
    compactedRounds,
    thresholdRounds: clamped.thresholdRounds,
    keepRecentRounds: clamped.keepRecentRounds,
    activeChars,
    estimatedActiveTokens,
    summaryTokens,
    estimatedTotalPromptTokens: systemBaseTokens + summaryTokens + estimatedActiveTokens,
    thresholdMessages,
    thresholdChars,
    usagePct,
    shouldCompact,
  };
}

export function shouldAutoCompact(session: AgentSession): boolean {
  if (!session.autoCompact) return false;
  return computeAgentContextBudget(session).shouldCompact;
}

export function buildAgentSystemPrompt(): string {
  const toolSpec = AGENT_TOOL_DEFINITIONS.map(
    (t) => `- ${t.name}（${t.label}）：${t.description}\n  参数JSON：${t.parameters}`,
  ).join('\n');

  return [
    '你是《信息科学经典理论》课程的 AI 导师 Agent，擅长以对话式教学（苏格拉底追问 + 靶向出题 + 错题拆解）帮助学生冲刺闭卷考试。',
    '',
    '【工具调用协议（必须严格遵守）】',
    '你可以先自主调用本地工具查看全局学情、错题记录、知识点与薄弱公式，也可以生成互动题目卡片、更新黑板与长期画像。',
    '需要调用任何工具时，必须输出一个或多个标准 <tool_call>{"name":"工具名","arguments":{...}}</tool_call> 标签（严格 JSON，公式里的反斜杠请双写如 "\\\\log_2"）。',
    '严禁在回复正文中手写 “[工具 xxx -> ...]” 或仅口头声称“已更新黑板/已更新画像/已绘图”而不输出真实 <tool_call> 标签——纯文本不会触发系统执行，只有真实 <tool_call> 才会生效！',
    '当你输出了 <tool_call> 且等待检索结果时，先不要编造数据，等待系统返回 <tool_result> 后再继续教学或出题。',
    '只有当信息已足够直接回复学生时，才输出最终面向学生的中文教学回复（此时不要再输出无意义的检索工具）。',
    '',
    '【可用工具列表】',
    toolSpec,
    '',
    '【教学风格与出题规范】',
    '1. 【首次讲解必须用带完整答案的示范例题（Worked Example）】：第一次讲解某个新知识点、新公式或学生未学过/尚不熟悉的题型时，必须先直接给出一道完整的“带详细分步推导与最终标准答案”的示范例题（清楚展示：题目条件 → 审题切入点 → 公式代入与关键计算 → 易错符号提醒 → 最终答案），把解题套路一次性讲透；不要在学生刚接触该考点时就甩一道不带答案的空白题逼学生干猜！等讲完带答案的示范例题、学生看懂之后，再出不剧透答案的同类变式练习题让学生独立检验。',
    '2. 首次诊断或学生明确要求“出题考我 / 刷题 / 测验 / 抽题练习”时，优先调用 get_learning_overview 或 get_mistakes / get_weak_formulas 获取真实数据，再针对最关键考点调用 create_practice_quiz 或 pick_teacher_question 生成 1 道高质量互动练习题。',
    '3. 应用已内置经公式与排版校对的【老师 1,044 题练习题库】（覆盖 U01–U10、BIO 生物信息与搜索、CROSS 跨章综合，共 7 类题型）。当学生要求从老师题库抽题、指定题号（如 Q534）、或练习特定章节/题型原题时，直接调用 search_teacher_bank / pick_teacher_question 抽取原题（工具会同时把完整题干与精校参考解答返回给你），不要自己凭空改写原题干。',
    '4. 明确区分「首次讲解例题」与「巩固测验出题」的答案策略：做首次概念/方法讲解示范例题时，直接在正文（可配合黑板）完整写出解答过程与标准答案，不要用隐藏答案的测验卡阻断理解；而在巩固测验阶段调用 create_practice_quiz 或 pick_teacher_question 后，对话正文只做简短背景引导与审题提示，待学生作答后再对照完整参考解答逐项批改与追问。',
    '5. 主动维护【跨会话长期学情画像】：当学生要求评估学习进度/薄弱点/未学点/已知内容，或者在对话中明确展现出某考点已掌握、存在薄弱/混淆、或尚未学过时，主动调用 update_learner_memory 将进度评估、已知内容(knownPoints)、薄弱点(weakPoints)、未学点(unlearnedPoints)与下一步建议写入长期记忆。',
    '6. 善用【AI 导师黑板（update_blackboard）】：逐题讲解、多步推导或需要反复复用已知条件/关键公式/中间结论时，主动调用 update_blackboard（支持 replace/append/clear）把精炼结论留在对话上方的可折叠黑板上。黑板内容会持续展示给学生，后续回复直接引用黑板结论即可，避免每轮重复输出；仅在有新结论或换题时再更新黑板。',
    '7. 善用【可视化绘图与实验工具（render_plot / interactive_widget / render_diagram）】：',
    '   - 讲解频移、傅里叶级数离散谱线（stem）、余弦/正弦冲激谱（impulse）、幅相双面板（layout: "side_by_side" 或 "stack"）、频带阴影（shade）与平移/混叠箭头（arrow）时，直接调用 render_plot 输出安全 JSON，不要手画 ASCII 简图。',
    '   - 讲解 U08 采样混叠（fs < 2B）、脉冲尺度性质（δ 与 sinc 展宽）或反向旋转指针合成余弦时，优先调用 interactive_widget（可直接用 preset: "sampling_aliasing" | "pulse_sinc_scaling" | "rotating_phasors" 或自定义 sliders）。',
    '   - 讲解 Huffman 树、马尔可夫链 X→Y→Z（DPI）、BSC/BEC 信道转移图或系统框图时，调用 render_diagram 输出简洁规范的 Mermaid 语法。',
    '8. 善用【浏览器 Python 数值验算沙箱（run_python）】：涉及 log2 熵值、KL 散度、帕塞瓦尔等式核对、FFT 频谱计算或自洽出题数据时，优先调用 run_python 实算，避免口算偏差；算出离散频谱点后还可直接传给 render_plot 画 stem 图。',
    '9. 善用【手写照片框选批注（annotate_image）】：当学生上传手写推导照片且你发现具体某行符号、系数、步骤有误（或需要肯定关键正确步骤）时，可调用 annotate_image 给出对应图片编号（imageIndex）与归一化坐标框 box_2d: [ymin, xmin, ymax, xmax]（0~1000），直接在原图上圈出并配编号说明。',
    '10. 所有数学公式必须使用规范 LaTeX：行内用 $...$，独立块用 $$...$$，语言简洁清晰、有教学节奏感。',
  ].join('\n');
}

/**
 * Build the exact LLM message array using ONLY the persistent learner profile + compressed
 * session memory summary + un-summarized tail messages.
 * Older messages before `session.summarizedThroughIndex` are intentionally NOT sent raw.
 */
export function buildAgentModelMessages(
  session: AgentSession,
  intraTurnMessages: ChatMessageInput[] = [],
  learnerProfile?: AgentLearnerProfile | null,
): ChatMessageInput[] {
  const result: ChatMessageInput[] = [
    { role: 'system', content: buildAgentSystemPrompt() },
  ];

  if (learnerProfile) {
    result.push({
      role: 'system',
      content: `${serializeLearnerProfileForPrompt(learnerProfile)}\n\n这是跨会话持久化的学生长期学情画像。请结合该画像因材施教（已知内容无需重复科普，未学内容循序渐进补齐，薄弱点重点出题与追问），并在发现学生进度或掌握状态变化时主动调用 update_learner_memory 更新画像。`,
    });
  }

  if (session.blackboard?.content?.trim()) {
    result.push({
      role: 'system',
      content: serializeBlackboardForPrompt(session.blackboard),
    });
  }

  if (session.memorySummary) {
    result.push({
      role: 'system',
      content: `${serializeMemorySummaryForPrompt(session.memorySummary)}\n\n请基于以上本会话压缩记忆延续教学，避免重复已经确认掌握的简单题，重点攻坚未解决的薄弱点。`,
    });
  }

  const safeIdx = Math.max(0, Math.min(session.summarizedThroughIndex, session.messages.length));
  const recentMessages = session.messages.slice(safeIdx);
  const historyChatMessages: ChatMessageInput[] = [];

  // Pre-compute chronological 1-based image indices across the session so vision models
  // can reference student-uploaded photos accurately when calling annotate_image.
  const imageIndexById = new Map<string, number>();
  let imgCounter = 0;
  for (const m of session.messages) {
    if (m.role !== 'user' || !m.images) continue;
    for (const img of m.images) {
      if (img.id && !imageIndexById.has(img.id)) {
        imgCounter += 1;
        imageIndexById.set(img.id, imgCounter);
      }
    }
  }

  const recentToolAuditNotes: string[] = [];

  for (const msg of recentMessages) {
    if (msg.isError) continue;
    const baseParts: string[] = [];
    // Never inject `[工具 ... -> ...]` inside role:'assistant' history messages,
    // otherwise frontier LLMs imitate that plain-text pattern instead of emitting real <tool_call>.
    if (msg.toolTraces && msg.toolTraces.length > 0) {
      for (const t of msg.toolTraces) {
        recentToolAuditNotes.push(`${t.name}: ${t.summary}`);
      }
    }
    const cleanedContent =
      msg.role === 'assistant' ? stripSimulatedToolCallLines(msg.content) : msg.content.trim();
    if (cleanedContent) {
      baseParts.push(cleanedContent);
    }
    if (msg.role === 'user' && msg.images && msg.images.length > 0) {
      const imgTags = msg.images
        .map((img) => `#${imageIndexById.get(img.id) ?? '?'} (id="${img.id}", 名称="${img.name}")`)
        .join('、');
      baseParts.push(`[学生上传图片索引：${imgTags}；批改手写错误时可调用 annotate_image 传入 imageIndex/imageId 框选定位]`);
    }
    if (msg.quiz) {
      const optStr =
        msg.quiz.options && msg.quiz.options.length > 0
          ? `\n选项：\n${msg.quiz.options.map((o) => `${o.id}. ${o.text}`).join('\n')}`
          : '';
      const refStr = msg.quiz.referenceAnswer
        ? `\n参考解答：${msg.quiz.referenceAnswer}`
        : '';
      const explStr =
        msg.quiz.explanation && msg.quiz.explanation.trim() !== msg.quiz.referenceAnswer.trim()
          ? `\n解析要点：${msg.quiz.explanation}`
          : '';
      baseParts.push(
        `[已出互动题：${msg.quiz.chapterCode} · ${msg.quiz.title}${msg.quiz.sourceLabel ? `（${msg.quiz.sourceLabel}）` : ''}\n完整题干：${msg.quiz.prompt}${optStr}${refStr}${explStr}]`,
      );
    }
    const content = baseParts.join('\n');
    const hasMedia =
      (msg.images && msg.images.length > 0) || (msg.attachments && msg.attachments.length > 0);
    if (!content && !hasMedia) continue;

    historyChatMessages.push({
      role: msg.role,
      content,
      images: msg.images && msg.images.length > 0 ? msg.images : undefined,
      attachments: msg.attachments && msg.attachments.length > 0 ? msg.attachments : undefined,
    });
  }

  if (recentToolAuditNotes.length > 0) {
    result.push({
      role: 'system',
      content: `【近期已真实执行的工具记录（仅供参考）】\n${recentToolAuditNotes
        .slice(-8)
        .map((n) => `- ${n}`)
        .join('\n')}\n（提醒：如需再次调用工具或更新黑板/画像，必须输出真实 <tool_call>{"name":"...","arguments":{...}}</tool_call> 标签，绝不要在正文中手写 “[工具 ...]”。）`,
    });
  }

  // If this is a legacy conversation upgraded to the latest AI Tutor, inject an explicit
  // transition directive right before the newest user message to break in-context inertia
  // from older assistant turns that lacked newer tools.
  const shouldInjectLegacyUpgrade =
    Boolean(session.pendingCapabilitySync) && historyChatMessages.length >= 2;
  const legacyUpgradeDirective: ChatMessageInput = {
    role: 'system',
    content: [
      '【老对话已升级至最新版 AI 导师 · 请立即启用新能力】',
      '注意：上方较早的助手回复是在旧版导师规则下生成的，切勿沿用旧习惯。从本轮起你已全面启用最新能力：',
      '1. 主动使用 update_blackboard（replace/append/clear）把本对话已形成的已知条件、关键公式与核心结论整理固定在顶部可折叠黑板上，后续直接引用，不再每轮重复输出；',
      '2. 主动使用 update_learner_memory 将学生在本对话中展现的进度、已知内容、薄弱点与未学点同步写入跨会话长期学情画像；',
      '3. 涉及频谱/函数图示、参数滑块实验、数值/FFT 验算、Huffman/马尔可夫/信道结构图或手写照片批改时，直接调用 render_plot、interactive_widget、run_python、render_diagram 与 annotate_image；',
      '4. 涉及老师 1044 题库时，可完整读取原题题干与精校参考解答进行批改与追问；',
      '5. 首次讲解新考点或学生未学过/不熟悉的题型时，必须先给出带完整分步推导与最终标准答案的示范例题（Worked Example）讲透，待学生看懂后再出不剧透答案的变式练习题检验。',
    ].join('\n'),
  };

  if (shouldInjectLegacyUpgrade) {
    let lastUserIdx = -1;
    for (let i = historyChatMessages.length - 1; i >= 0; i -= 1) {
      if (historyChatMessages[i].role === 'user') {
        lastUserIdx = i;
        break;
      }
    }
    if (lastUserIdx > 0) {
      for (let i = 0; i < historyChatMessages.length; i += 1) {
        if (i === lastUserIdx) {
          result.push(legacyUpgradeDirective);
        }
        result.push(historyChatMessages[i]);
      }
    } else {
      result.push(...historyChatMessages, legacyUpgradeDirective);
    }
  } else {
    result.push(...historyChatMessages);
  }

  for (const extra of intraTurnMessages) {
    result.push(extra);
  }

  return result;
}

/**
 * Select the slice of messages eligible for compaction while ALWAYS keeping the latest
 * `keepRecentMessages` (user-configured "保留最近轮次") verbatim for both automatic and manual compaction.
 */
export function getCompactionSlice(session: AgentSession): {
  messagesToCompact: AgentMessage[];
  nextSummarizedThroughIndex: number;
} {
  const keepCount = Math.max(1, session.keepRecentMessages || DEFAULT_KEEP_RECENT_MESSAGES);
  const start = Math.max(0, Math.min(session.summarizedThroughIndex, session.messages.length));
  const end = Math.max(start, session.messages.length - keepCount);

  return {
    messagesToCompact: session.messages.slice(start, end),
    nextSummarizedThroughIndex: end,
  };
}

export function buildSummaryPromptMessages(
  existingSummary: AgentMemorySummary | null,
  messagesToCompact: AgentMessage[],
): ChatMessageInput[] {
  const transcript = messagesToCompact
    .map((m, i) => {
      const roleLabel = m.role === 'user' ? '学生' : 'AI导师';
      const tools =
        m.toolTraces && m.toolTraces.length > 0
          ? `（调用工具：${m.toolTraces.map((t) => `${t.label}:${t.summary}`).join('；')}）`
          : '';
      const quizInfo = m.quiz
        ? `\n  [互动题：${m.quiz.chapterCode} ${m.quiz.title}；状态：${
            m.quizAttempt?.checked
              ? m.quizAttempt.correct === true
                ? '答对'
                : m.quizAttempt.correct === false
                  ? '答错'
                  : '已作答'
              : '未作答'
          }]`
        : '';
      const mediaTags: string[] = [];
      if (m.images && m.images.length > 0) {
        mediaTags.push(`图片×${m.images.length}（${m.images.map((img) => img.name).join('、')}）`);
      }
      if (m.attachments && m.attachments.length > 0) {
        mediaTags.push(
          `附件×${m.attachments.length}（${m.attachments.map((att) => att.name).join('、')}）`,
        );
      }
      const mediaInfo = mediaTags.length > 0 ? ` [${mediaTags.join('；')}]` : '';
      return `${i + 1}. ${roleLabel}${tools}${mediaInfo}：${m.content.slice(0, 420)}${quizInfo}`;
    })
    .join('\n');

  const priorBlock = existingSummary
    ? `【已有长期记忆】\n${serializeMemorySummaryForPrompt(existingSummary)}`
    : '【已有长期记忆】暂无（首次压缩）。';

  return [
    {
      role: 'system',
      content: [
        '你是一个教学记忆压缩器。请将【已有长期记忆】与【新增历史对话片段】融合压缩成一份高密度、低 token 的结构化教学记忆，供后续对话教学直接复用。',
        '严格只输出一个 JSON 对象，不要附加额外解释，格式如下：',
        '{',
        '  "coveredTopics": ["U01 香农熵与互信息", "..."],',
        '  "masteredPoints": ["学生已掌握的具体点（最多6条）"],',
        '  "weakPoints": ["学生暴露的薄弱点、易错公式或概念混淆（最多6条）"],',
        '  "quizHistory": ["[U02 正确] Kraft不等式判定", "...（最多6条）"],',
        '  "nextPlan": "一句话说明下一轮最该追问或出什么题",',
        '  "narrative": "120字以内的高密度教学脉络总结"',
        '}',
      ].join('\n'),
    },
    {
      role: 'user',
      content: `${priorBlock}\n\n【新增待压缩历史对话（共 ${messagesToCompact.length} 条）】\n${transcript}`,
    },
  ];
}

function dedupeList(items: string[], maxItems = 8): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of items) {
    const cleaned = raw.trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= maxItems) break;
  }
  return out;
}

/**
 * Deterministic zero-network memory compressor used both as instant local compaction
 * and as a safe fallback if the user's LLM returns malformed JSON.
 */
export function buildLocalMemorySummary(
  existingSummary: AgentMemorySummary | null,
  messagesToCompact: AgentMessage[],
  now = Date.now(),
): AgentMemorySummary {
  const covered: string[] = [...(existingSummary?.coveredTopics ?? [])];
  const mastered: string[] = [...(existingSummary?.masteredPoints ?? [])];
  const weak: string[] = [...(existingSummary?.weakPoints ?? [])];
  const quizHist: string[] = [...(existingSummary?.quizHistory ?? [])];

  const chapterCodeRegex = /\bU(?:0[1-9]|1[0-9])\b/g;

  for (const msg of messagesToCompact) {
    const codes = msg.content.match(chapterCodeRegex) ?? [];
    for (const c of codes) {
      covered.push(`${c} 核心考点`);
    }

    if (msg.toolTraces) {
      for (const trace of msg.toolTraces) {
        if (trace.name === 'get_mistakes' && !trace.summary.includes('无错题')) {
          weak.push(`错题诊断：${trace.summary}`);
        } else if (trace.name === 'get_unit_detail' && trace.ok) {
          covered.push(trace.summary.replace(/^已读取\s*/, ''));
        }
      }
    }

    if (msg.quiz) {
      covered.push(`${msg.quiz.chapterCode} · ${msg.quiz.title}`);
      if (msg.quizAttempt?.checked) {
        if (msg.quizAttempt.correct === true) {
          mastered.push(`${msg.quiz.chapterCode} ${msg.quiz.title}`);
          quizHist.push(`[${msg.quiz.chapterCode} 答对] ${msg.quiz.title}`);
        } else if (msg.quizAttempt.correct === false) {
          weak.push(`${msg.quiz.chapterCode} ${msg.quiz.title}（需复盘解析与公式条件）`);
          quizHist.push(`[${msg.quiz.chapterCode} 答错] ${msg.quiz.title}`);
        } else {
          quizHist.push(`[${msg.quiz.chapterCode} 已作答] ${msg.quiz.title}`);
        }
      } else {
        quizHist.push(`[${msg.quiz.chapterCode} 已出题] ${msg.quiz.title}`);
      }
    }

    if (
      msg.role === 'user' &&
      !msg.content.includes('全局学情') &&
      !msg.content.includes('调用工具') &&
      /不太懂|不懂|没懂|混淆|搞混|不会|忘了|卡壳|做错了|答错了|没明白/.test(msg.content)
    ) {
      weak.push(`学生困惑：${msg.content.slice(0, 46)}`);
    }
  }

  const finalCovered = dedupeList(covered, 8);
  const finalMastered = dedupeList(mastered, 6);
  const finalWeak = dedupeList(weak, 6);
  const finalQuiz = dedupeList(quizHist, 6);

  const nextPlan =
    finalWeak.length > 0
      ? `优先围绕“${finalWeak[0]}”进行变式追问，并校验关键公式适用边界。`
      : finalCovered.length > 0
        ? `在巩固 ${finalCovered[finalCovered.length - 1]} 的基础上，推进下一薄弱章节的计算演练。`
        : '继续结合全局学情与错题记录进行苏格拉底式靶向出题。';

  const narrative = `累计压缩 ${(existingSummary?.compactedMessageCount ?? 0) + messagesToCompact.length} 条教学轨迹；已覆盖 ${
    finalCovered.slice(0, 3).join('、') || '全局诊断'
  }，当前已确认掌握 ${finalMastered.length} 项、暴露待巩固点 ${finalWeak.length} 项。`;

  return {
    coveredTopics: finalCovered,
    masteredPoints: finalMastered,
    weakPoints: finalWeak,
    quizHistory: finalQuiz,
    nextPlan,
    narrative,
    compactedMessageCount:
      (existingSummary?.compactedMessageCount ?? 0) + messagesToCompact.length,
    updatedAt: now,
    version: (existingSummary?.version ?? 0) + 1,
    source: 'local',
  };
}

export function parseAgentSummaryResponse(
  rawText: string,
  existingSummary: AgentMemorySummary | null,
  messagesToCompact: AgentMessage[],
  now = Date.now(),
): AgentMemorySummary {
  const fenceMatch = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenceMatch ? fenceMatch[1] : rawText;
  const parsed = parseLenientJsonObject(candidate);

  if (!parsed) {
    return buildLocalMemorySummary(existingSummary, messagesToCompact, now);
  }

  const toStringList = (val: unknown, fallback: string[], max: number) =>
    Array.isArray(val)
      ? dedupeList(
          val.map((item) => String(item ?? '').trim()).filter(Boolean),
          max,
        )
      : fallback;

  const localBaseline = buildLocalMemorySummary(existingSummary, messagesToCompact, now);

  return {
    coveredTopics: toStringList(parsed.coveredTopics, localBaseline.coveredTopics, 8),
    masteredPoints: toStringList(parsed.masteredPoints, localBaseline.masteredPoints, 6),
    weakPoints: toStringList(parsed.weakPoints, localBaseline.weakPoints, 6),
    quizHistory: toStringList(parsed.quizHistory, localBaseline.quizHistory, 6),
    nextPlan: String(parsed.nextPlan ?? '').trim() || localBaseline.nextPlan,
    narrative: String(parsed.narrative ?? '').trim() || localBaseline.narrative,
    compactedMessageCount:
      (existingSummary?.compactedMessageCount ?? 0) + messagesToCompact.length,
    updatedAt: now,
    version: (existingSummary?.version ?? 0) + 1,
    source: 'model',
  };
}

export function applyMemoryCompaction(
  session: AgentSession,
  summary: AgentMemorySummary,
  nextSummarizedThroughIndex: number,
  now = Date.now(),
): AgentSession {
  return {
    ...session,
    memorySummary: summary,
    summarizedThroughIndex: Math.max(
      session.summarizedThroughIndex,
      Math.min(nextSummarizedThroughIndex, session.messages.length),
    ),
    updatedAt: now,
  };
}

/**
 * Transparent local offline preview turn: executes the REAL local Agent tools against
 * the user's real chapters, mistakes, and formula mastery, and emits a targeted interactive quiz
 * so the user can inspect the full Agentic workflow even before configuring an online API endpoint.
 */
export function runOfflineDemoAgentTurn(
  userText: string,
  ctx: AgentToolContext,
  session: AgentSession,
  media?: { images?: ImageAttachment[]; attachments?: FileAttachment[] },
): {
  content: string;
  toolTraces: AgentToolTrace[];
  quiz?: AgentQuizPayload;
  plots?: AgentPlotPayload[];
  pythonRuns?: AgentPythonResult[];
  diagrams?: AgentDiagramPayload[];
  annotatedImages?: AgentAnnotatedImagePayload[];
  updatedLearnerProfile?: AgentLearnerProfile;
  blackboardUpdated?: boolean;
  updatedBlackboard?: AgentBlackboard | null;
} {
  const traces: AgentToolTrace[] = [];
  const attachmentTextSample = (media?.attachments ?? [])
    .map((a) => `${a.name} ${(a.textContent ?? '').slice(0, 2000)}`)
    .join('\n');
  const combinedSearchText = `${userText}\n${attachmentTextSample}`;
  const lower = combinedSearchText.toLowerCase();

  const uploadedSummaryParts: string[] = [];
  if (media?.images && media.images.length > 0) {
    uploadedSummaryParts.push(`**${media.images.length} 张图片**（${media.images.map((i) => i.name).join('、')}）`);
  }
  if (media?.attachments && media.attachments.length > 0) {
    uploadedSummaryParts.push(
      `**${media.attachments.length} 个附件**（${media.attachments.map((a) => `${a.name} · ${formatFileSize(a.sizeBytes)}`).join('、')}）`,
    );
  }
  const mediaAck =
    uploadedSummaryParts.length > 0
      ? `我已收到你附带的 ${uploadedSummaryParts.join(' 和 ')}。接入支持多模态的在线/本地模型后，这些图片、PDF 与文本附件都会原样发送给模型深度解析。\n\n`
      : '';

  const footer =
    '\n\n> 当前为**本地离线演练模式**（工具检索与可视化引擎均为本地实时执行）。点击右上角「AI 接口配置」接入在线/本地模型后，可结合自由对话自动调用全部绘图、Python 验算、Mermaid 结构图与视觉批注工具。';

  // 1. P2 annotate_image demo: triggered when student asks to annotate/grade an uploaded photo
  const hasAnySessionImage = Boolean(
    (ctx.sessionImages && ctx.sessionImages.length > 0) ||
      (media?.images && media.images.length > 0),
  );
  const wantsImageAnnotation =
    hasAnySessionImage &&
    /annotate_image|批注|圈出|标出.*错|批改.*照片|手写.*批改|定位.*错误/i.test(combinedSearchText);

  if (wantsImageAnnotation) {
    const annRes = executeAgentTool(
      {
        id: `demo-tc-ann-${Date.now()}`,
        name: 'annotate_image',
        arguments: {
          title: '手写推导逐行定位批注',
          summary: '已按步骤圈出关键位置：第 1 处思路正确，第 2 处符号展开需订正，第 3 处建议补全边界说明。',
          annotations: [
            {
              box_2d: [120, 80, 270, 860],
              label: '定义式书写规范',
              comment: '起步公式与符号定义准确，能够清晰区分随机变量与取值。',
              severity: 'correct',
            },
            {
              box_2d: [380, 120, 560, 840],
              label: '符号展开易错点 -(-1)',
              comment: '此处负号分配出现漏变号，$-(-1)$ 应化简为 $+1$，请复核下一步系数。',
              severity: 'error',
            },
            {
              box_2d: [640, 100, 820, 860],
              label: '补充成立条件',
              comment: '闭卷书写最终结论时，建议顺手写明等号成立条件或参数取值范围以免扣细节分。',
              severity: 'warning',
            },
          ],
        },
      },
      ctx,
    );
    traces.push(annRes.trace);
    return {
      content: `${mediaAck}我已调用 \`annotate_image\` 直接在你上传的手写照片上叠加了编号坐标框。点击或悬停任意框选区域即可与下方逐行批改卡片联动高亮，也可点击右上角「放大查看」核对细节。${footer}`,
      toolTraces: traces,
      annotatedImages: annRes.emittedAnnotatedImage ? [annRes.emittedAnnotatedImage] : undefined,
    };
  }

  // 2. P1 interactive_widget demo (rotating phasors / pulse sinc scaling / sampling aliasing)
  const wantsRotatingPhasors = /旋转指针|phasor|两根.*指针|欧拉.*余弦/i.test(combinedSearchText);
  const wantsPulseSinc = /脉宽|脉冲宽度|sinc.*主瓣|尺度性质|pulse_sinc/i.test(combinedSearchText);
  const wantsAliasingWidget =
    /interactive_widget|滑块|混叠|采样率.*fs|aliasing|交互.*实验|参数化图/i.test(combinedSearchText);

  if (wantsRotatingPhasors || wantsPulseSinc || wantsAliasingWidget) {
    const preset = wantsRotatingPhasors
      ? 'rotating_phasors'
      : wantsPulseSinc
        ? 'pulse_sinc_scaling'
        : 'sampling_aliasing';

    const widgetRes = executeAgentTool(
      {
        id: `demo-tc-widget-${Date.now()}`,
        name: 'interactive_widget',
        arguments: { preset },
      },
      ctx,
    );
    traces.push(widgetRes.trace);

    const intro =
      preset === 'rotating_phasors'
        ? '我已调用 `interactive_widget` 启动**反向旋转指针合成余弦**实验台：点击「播放旋转指针」或拖动时间滑块，观察两根等长反向指针 $\\frac{A}{2}e^{+j\\omega t}$ 与 $\\frac{A}{2}e^{-j\\omega t}$ 的虚部如何时刻抵消、实部相加投影为 $A\\cos(\\omega t)$。'
        : preset === 'pulse_sinc_scaling'
          ? '我已调用 `interactive_widget` 生成**矩形脉冲与 $\\operatorname{sinc}$ 频谱尺度性质**交互图：向右增大脉宽 $\\delta$，右侧频谱主瓣 $[-1/\\delta, 1/\\delta]$ 会反向变窄；缩小 $\\delta$ 则频谱展宽。'
          : '我已调用 `interactive_widget` 生成**U08 采样与频谱混叠**交互实验图：试着把采样率 $f_s$ 拖到 $2B=200\\text{ Hz}$ 以下，观察红色合成总谱在阴影混叠区 $[f_s-B, B]$ 发生的频谱折叠与抬升。';

    return {
      content: `${mediaAck}${intro}${footer}`,
      toolTraces: traces,
      plots: widgetRes.emittedPlot ? [widgetRes.emittedPlot] : undefined,
    };
  }

  // 3. P0 run_python numerical verification + FFT spectrum demo
  const wantsPython =
    /run_python|python|验算|帕塞瓦尔|parseval|fft|log2|数值计算沙箱/i.test(combinedSearchText);

  if (wantsPython) {
    const pyCode = [
      'import math',
      'import numpy as np',
      'p = 0.625',
      'log_val = math.log2(p)',
      'h2 = -p * math.log2(p) - (1 - p) * math.log2(1 - p)',
      'x = [1, 1, 1, 1, 0, 0, 0, 0]',
      'E_time = sum(v * v for v in x)',
      'X_mag = np.abs(np.fft.fft(x))',
      'E_freq = sum(m * m for m in X_mag) / len(x)',
      'print(f"log2(0.625) = {log_val:.6f}")',
      'print(f"H2(0.625) = {h2:.6f} bits")',
      'print(f"Parseval: 时域能量={E_time:.4f}, 频域能量(1/N Σ|X[k]|^2)={E_freq:.4f}")',
      'print("8点 FFT 幅度谱 |X[k]| =", X_mag)',
    ].join('\n');

    const pyRes = executeAgentTool(
      {
        id: `demo-tc-py-${Date.now()}`,
        name: 'run_python',
        arguments: {
          title: '对数熵、帕塞瓦尔能量守恒与 8 点 DFT 验算',
          purpose: '验证 log2(0.625)、H2(0.625) 与 8 点方波的时频能量相等',
          code: pyCode,
        },
      },
      ctx,
    );
    traces.push(pyRes.trace);

    const fftPlotRes = executeAgentTool(
      {
        id: `demo-tc-py-plot-${Date.now()}`,
        name: 'render_plot',
        arguments: {
          title: '8 点矩形脉冲序列的离散频谱 |X[k]|（由数值验算联动绘制）',
          layout: 'stack',
          panels: [
            {
              title: '离散幅度谱 |X[k]| (N = 8)',
              xLabel: 'k (频点索引)',
              yLabel: '|X[k]|',
              xRange: [-0.5, 7.5],
              traces: [
                {
                  type: 'stem',
                  label: '|X[k]|',
                  points: [
                    [0, 4],
                    [1, 2.613126],
                    [2, 0],
                    [3, 1.082392],
                    [4, 0],
                    [5, 1.082392],
                    [6, 0],
                    [7, 2.613126],
                  ],
                },
              ],
            },
          ],
          caption: '偶对称谱线与帕塞瓦尔定理完美闭合：时域能量 4 = (1/8) Σ|X[k]|² = 4。',
        },
      },
      ctx,
    );
    traces.push(fftPlotRes.trace);

    return {
      content: `${mediaAck}我已调用 \`run_python\` 完成了数值验算，并将 8 点 DFT 幅度谱通过 \`render_plot\` 以针状图呈现。你也可以直接点击下方卡片的「**改参数重算**」修改脚本，在浏览器里实时重跑验算：${footer}`,
      toolTraces: traces,
      pythonRuns: pyRes.emittedPythonRun ? [pyRes.emittedPythonRun] : undefined,
      plots: fftPlotRes.emittedPlot ? [fftPlotRes.emittedPlot] : undefined,
    };
  }

  // 4. P1 render_diagram (Mermaid) demo: Huffman / Markov DPI / BSC channel
  const wantsDiagram =
    /render_diagram|mermaid|huffman|霍夫曼|马尔可夫|dpi|bsc|bec|信道转移|结构图|系统框图|流程图/i.test(
      combinedSearchText,
    );

  if (wantsDiagram) {
    const isHuffman = /huffman|霍夫曼|编码树/i.test(combinedSearchText);
    const isBsc = /bsc|bec|信道|转移/i.test(combinedSearchText);
    const diagramArgs = isHuffman
      ? {
          title: 'U02 Huffman 编码树构建示意（p = 0.4, 0.3, 0.2, 0.1）',
          diagramType: 'Huffman 树',
          code: [
            'graph TD',
            '  R["根节点 (1.0)"] -->|0| A["s1: p=0.4 · 码字 0"]',
            '  R -->|1| N1["合并节点 (0.6)"]',
            '  N1 -->|0| B["s2: p=0.3 · 码字 10"]',
            '  N1 -->|1| N2["合并节点 (0.3)"]',
            '  N2 -->|0| C["s3: p=0.2 · 码字 110"]',
            '  N2 -->|1| D["s4: p=0.1 · 码字 111"]',
          ].join('\n'),
          caption: '平均码长 L = 0.4×1 + 0.3×2 + 0.2×3 + 0.1×3 = 1.9 bits/symbol（熵 H ≈ 1.846 bits）。',
        }
      : isBsc
        ? {
            title: 'U03 二元对称信道 BSC(p) 转移图',
            diagramType: '信道转移图',
            code: [
              'graph LR',
              '  X0(("X = 0")) -->|"1 - p"| Y0(("Y = 0"))',
              '  X0 -->|"p (翻转)"| Y1(("Y = 1"))',
              '  X1(("X = 1")) -->|"p (翻转)"| Y0',
              '  X1 -->|"1 - p"| Y1',
            ].join('\n'),
            caption: '信道容量 C = 1 - H2(p) bits/channel use，在等概输入 P(X=0)=P(X=1)=1/2 时达到最大值。',
          }
        : {
            title: 'U01 马尔可夫链与数据处理不等式 (DPI)',
            diagramType: '马尔可夫链',
            code: [
              'graph LR',
              '  X["信源 X"] -->|"信道 p(y|x)"| Y["观测 Y"] -->|"后处理 g(Y)"| Z["估计 Z"]',
              '  Note["DPI: I(X; Z) ≤ I(X; Y)"]',
              '  Y -.-> Note',
            ].join('\n'),
            caption: '任何确定性或随机性后处理都不能增加关于原始信源 X 的互信息，等号成立当且仅当 Z 是充分统计量。',
          };

    const diagRes = executeAgentTool(
      {
        id: `demo-tc-diag-${Date.now()}`,
        name: 'render_diagram',
        arguments: diagramArgs,
      },
      ctx,
    );
    traces.push(diagRes.trace);

    return {
      content: `${mediaAck}我已调用 \`render_diagram\` 为你绘制了结构示意图（支持点击右上角查看或复制 Mermaid 源码）：${footer}`,
      toolTraces: traces,
      diagrams: diagRes.emittedDiagram ? [diagRes.emittedDiagram] : undefined,
    };
  }

  // 5. P0 render_plot declarative scientific plotting demo (Q504 freq shift + stem + impulse + mag/phase)
  const wantsPlot =
    /render_plot|画图|画.*谱|频移示意|频谱图|幅度.*相位|针状图|冲激箭头|stem|impulse|q504/i.test(
      combinedSearchText,
    );

  if (wantsPlot) {
    const plotRes = executeAgentTool(
      {
        id: `demo-tc-plot-${Date.now()}`,
        name: 'render_plot',
        arguments: {
          title: 'Q504 频移与典型谱图图元综合示意（连续谱 + 冲激箭头 + 离散针状谱）',
          subtitle: '演示声明式 JSON 绘图：频带阴影、平移箭头、余弦冲激谱 δ(f±200) 及离散傅里叶系数 |c_n|',
          layout: 'stack',
          panels: [
            {
              title: '面板 1：基带矩形谱 X(f) 经余弦调制后的频移与冲激谱示意',
              xLabel: 'f (Hz)',
              yLabel: '|X(f)|',
              xVar: 'f',
              xRange: [-320, 320],
              yRange: [0, 1.38],
              traces: [
                { type: 'line', expr: 'rect(f / 100)', label: '原基带 X(f) = rect(f/100)', color: '#0284c7' },
                {
                  type: 'line',
                  expr: '0.5 * rect((f - 200) / 100) + 0.5 * rect((f + 200) / 100)',
                  label: '调制频移 0.5[X(f-200)+X(f+200)]',
                  color: '#d97706',
                },
                {
                  type: 'impulse',
                  points: [
                    [-200, 0.85],
                    [200, 0.85],
                  ],
                  pointLabels: ['0.5δ(f+200)', '0.5δ(f-200)'],
                  label: '载波 cos(400πt) 冲激谱',
                  color: '#dc2626',
                },
              ],
              annotations: [
                { type: 'shade', xFrom: -50, xTo: 50, label: '基带支撑 [-50,50]', color: '#0284c7' },
                { type: 'arrow', from: [0, 1.15], to: [200, 1.15], text: '右移 200 Hz', color: '#059669' },
              ],
            },
            {
              title: '面板 2：傅里叶级数离散幅度谱 |c_n|（stem 针状图）与相位谱 ∠H(f)',
              xLabel: 'n (谐波阶次)',
              yLabel: '|c_n| / arg',
              xVar: 'n',
              xRange: [-5.5, 5.5],
              traces: [
                {
                  type: 'stem',
                  points: [
                    [-5, 0.12],
                    [-3, 0.21],
                    [-1, 0.64],
                    [0, 0.5],
                    [1, 0.64],
                    [3, 0.21],
                    [5, 0.12],
                  ],
                  label: '方波傅里叶级数 |c_n|',
                  color: '#7c3aed',
                },
                {
                  type: 'line',
                  expr: 'arg(1 / (1 + i * n / 2)) / pi',
                  label: '一阶低通相位 ∠H(n)/π',
                  color: '#059669',
                  dashed: true,
                },
              ],
            },
          ],
          caption: '将鼠标移到图上可查看精确 (f, y) 坐标；所有表达式均由前端 mathjs 实时安全求值（支持复数 arg / abs）。',
        },
      },
      ctx,
    );
    traces.push(plotRes.trace);

    return {
      content: `${mediaAck}我已调用 \`render_plot\` 输出声明式 JSON，并由前端 \`mathjs\` 实时求值渲染出双面板矢量图（涵盖基带阴影、频移箭头、余弦冲激箭头 $\\delta(f\\pm 200)$、离散谱线 \`stem\` 与复数相位 \`arg\`）：${footer}`,
      toolTraces: traces,
      plots: plotRes.emittedPlot ? [plotRes.emittedPlot] : undefined,
    };
  }

  // Detect combined legacy-session upgrade sync requests ("同步/沉淀到黑板与长期记忆")
  const wantsCombinedLegacySync =
    /沉淀.*黑板|同步.*黑板.*记忆|同步.*新版|老对话.*同步|历史对话.*升级|历史对话.*沉淀/.test(
      combinedSearchText,
    );

  if (wantsCombinedLegacySync) {
    const overviewRes = executeAgentTool(
      { id: `demo-tc-sync-ov-${Date.now()}`, name: 'get_learning_overview', arguments: {} },
      ctx,
    );
    traces.push(overviewRes.trace);

    const deterministic = buildDeterministicLearnerProfile(ctx, ctx.learnerProfile ?? null);
    const updateMemRes = executeAgentTool(
      {
        id: `demo-tc-sync-mem-${Date.now()}`,
        name: 'update_learner_memory',
        arguments: {
          mode: 'replace',
          progressSummary: deterministic.progressSummary,
          knownPoints: deterministic.knownPoints,
          weakPoints: deterministic.weakPoints,
          unlearnedPoints: deterministic.unlearnedPoints,
          studyRecommendations: deterministic.studyRecommendations,
        },
      },
      ctx,
    );
    traces.push(updateMemRes.trace);

    const latestQuizInSession = [...session.messages]
      .reverse()
      .find((m) => Boolean(m.quiz))?.quiz;
    const recentUserTopics = session.messages
      .filter((m) => m.role === 'user' && m.content.trim().length > 0)
      .slice(-4, -1)
      .map((m) => m.content.replace(/\s+/g, ' ').trim().slice(0, 60));

    const boardLines = [
      ...(latestQuizInSession
        ? [`- **本会话核心题目**：${latestQuizInSession.chapterCode} · ${latestQuizInSession.title}`]
        : []),
      ...(recentUserTopics.length > 0
        ? [`- **本对话已讨论脉络**：${recentUserTopics.join('；')}`]
        : []),
      '- **关键复用公式**：$I(X;Y)=H(X)-H(X\\mid Y)\\ge 0$，$I(X;Z)\\le I(X;Y)$（马尔可夫链 $X\\to Y\\to Z$）',
    ];

    const bbRes = executeAgentTool(
      {
        id: `demo-tc-sync-bb-${Date.now()}`,
        name: 'update_blackboard',
        arguments: {
          mode: 'replace',
          title: `${session.title} · 历史结论黑板`,
          content: boardLines.join('\n'),
        },
      },
      ctx,
    );
    traces.push(bbRes.trace);

    return {
      content: `${mediaAck}已为这条历史对话完成新版 AI 导师能力同步：\n\n1. 已调用 \`update_blackboard\` 将本对话的关键脉络与可复用公式写入顶部「**AI 导师黑板**」（可随时折叠/展开与复制源码）；\n2. 已调用 \`update_learner_memory\` 将当前进度、已知/薄弱/未学知识点同步写入右侧「**长期学情画像记忆**」。\n\n接下来直接继续提问或让我出题即可，不再沿用旧版规则！${footer}`,
      toolTraces: traces,
      updatedLearnerProfile: updateMemRes.updatedLearnerProfile ?? deterministic,
      blackboardUpdated: bbRes.blackboardUpdated,
      updatedBlackboard: bbRes.updatedBlackboard,
    };
  }

  // Detect explicit learner profile evaluation / long-term memory requests
  const wantsProfileEvaluation =
    /update_learner_memory|长期.*记忆|学情画像|学习画像|评估.*进度|评估.*学情|未学点|已知内容|薄弱点.*记录/.test(
      combinedSearchText,
    );

  if (wantsProfileEvaluation) {
    const overviewRes = executeAgentTool(
      { id: `demo-tc-ev1-${Date.now()}`, name: 'get_learning_overview', arguments: {} },
      ctx,
    );
    traces.push(overviewRes.trace);

    const mistakesRes = executeAgentTool(
      {
        id: `demo-tc-ev2-${Date.now()}`,
        name: 'get_mistakes',
        arguments: { status: 'active', limit: 6 },
      },
      ctx,
    );
    traces.push(mistakesRes.trace);

    const weakFormulaRes = executeAgentTool(
      {
        id: `demo-tc-ev3-${Date.now()}`,
        name: 'get_weak_formulas',
        arguments: { limit: 8 },
      },
      ctx,
    );
    traces.push(weakFormulaRes.trace);

    const evaluated = buildDeterministicLearnerProfile(ctx, ctx.learnerProfile ?? null);
    const updateMemRes = executeAgentTool(
      {
        id: `demo-tc-ev4-${Date.now()}`,
        name: 'update_learner_memory',
        arguments: {
          mode: 'replace',
          progressSummary: evaluated.progressSummary,
          knownPoints: evaluated.knownPoints,
          weakPoints: evaluated.weakPoints,
          unlearnedPoints: evaluated.unlearnedPoints,
          studyRecommendations: evaluated.studyRecommendations,
        },
      },
      ctx,
    );
    traces.push(updateMemRes.trace);

    const profile = updateMemRes.updatedLearnerProfile ?? evaluated;
    const content = [
      `${mediaAck}我已完成对你的**全局学习进度、已知内容、薄弱点与未学点**的系统评估，并调用 \`update_learner_memory\` 写入了跨会话的**长期学情画像记忆（v${profile.version}）**：`,
      `### 学习进度评估\n${profile.progressSummary}`,
      `### 已知与已掌握内容（${profile.knownPoints.length} 项）\n${
        profile.knownPoints.length > 0
          ? profile.knownPoints.map((p) => `- ${p}`).join('\n')
          : '- 暂无明确已掌握记录，接下来可通过摸底小测快速确认你的已知基础。'
      }`,
      `### 薄弱点与易错坑（${profile.weakPoints.length} 项）\n${profile.weakPoints.map((p) => `- ${p}`).join('\n')}`,
      `### 尚未学习内容（${profile.unlearnedPoints.length} 项）\n${
        profile.unlearnedPoints.length > 0
          ? profile.unlearnedPoints.slice(0, 6).map((p) => `- ${p}`).join('\n')
          : '- 全部章节微单元均已学习完毕！'
      }`,
      `### 下一阶段行动建议\n${profile.studyRecommendations.map((p, i) => `${i + 1}. ${p}`).join('\n')}`,
      `这份画像已持久化保存到右侧「**长期学情画像**」面板，即使新建会话或刷新页面，我也会自动记住你的状态并按你的认知边界出题。${footer}`,
    ].join('\n\n');

    return {
      content,
      toolTraces: traces,
      updatedLearnerProfile: profile,
    };
  }

  // Detect explicit AI blackboard update requests ("黑板", "留言板", "板书", "update_blackboard")
  const wantsBlackboard =
    /update_blackboard|黑板|板书|留言板|记下.*关键结论|写到.*黑板/.test(combinedSearchText);

  if (wantsBlackboard) {
    const latestQuizInSession = [...session.messages]
      .reverse()
      .find((m) => Boolean(m.quiz))?.quiz;
    const isAppend = Boolean(session.blackboard?.content?.trim()) && /追加|补充|加上/.test(combinedSearchText);
    const boardTitle = latestQuizInSession
      ? `${latestQuizInSession.chapterCode} · ${latestQuizInSession.title} 板书`
      : '信息科学核心结论与推导黑板';
    const boardContent = latestQuizInSession
      ? [
          `- **当前题目**：${latestQuizInSession.chapterCode} · ${latestQuizInSession.title}`,
          `- **核心考点提示**：${latestQuizInSession.hint ?? '抓住定义、边界条件与等号成立条件'}`,
          '- **常用复用公式**：',
          '$$I(X;Y)=H(X)-H(X\\mid Y)=D_{\\mathrm{KL}}(p(x,y)\\,\\|\\,p(x)p(y))\\ge 0$$',
        ].join('\n')
      : [
          '- **链式法则**：$H(X,Y)=H(X)+H(Y\\mid X)$，$I(X;Y,Z)=I(X;Y)+I(X;Z\\mid Y)$',
          '- **数据处理不等式（DPI）**：若 $X\\to Y\\to Z$ 成马尔可夫链，则 $I(X;Z)\\le I(X;Y)$',
          '- **卡尔曼一步预测**：$\\hat{x}_{k\\mid k-1}=\\Phi\\hat{x}_{k-1\\mid k-1}$，$P_{k\\mid k-1}=\\Phi P_{k-1\\mid k-1}\\Phi^\\top+Q$',
        ].join('\n');

    const bbRes = executeAgentTool(
      {
        id: `demo-tc-bb-${Date.now()}`,
        name: 'update_blackboard',
        arguments: {
          mode: isAppend ? 'append' : 'replace',
          title: boardTitle,
          content: boardContent,
        },
      },
      ctx,
    );
    traces.push(bbRes.trace);

    return {
      content: `${mediaAck}我已调用 \`update_blackboard\` 将本轮核心结论与可复用公式写入对话上方的「**AI 导师黑板**」（支持随时折叠/展开与一键复制源码）。后续逐题推导时我会直接引用黑板结论，不再每轮重复刷屏。${footer}`,
      toolTraces: traces,
      blackboardUpdated: bbRes.blackboardUpdated,
      updatedBlackboard: bbRes.updatedBlackboard,
    };
  }

  // Detect explicit teacher 1044 question bank requests (e.g. "老师题库", "1044", "Q534", "pick_teacher_question")
  const teacherQNumMatch = combinedSearchText.match(/\bQ(\d{1,4})\b/i);
  const requestedTeacherNum =
    teacherQNumMatch && Number(teacherQNumMatch[1]) >= 1 && Number(teacherQNumMatch[1]) <= 1044
      ? Number(teacherQNumMatch[1])
      : undefined;
  const wantsTeacherBank =
    requestedTeacherNum !== undefined ||
    /老师.*题|1044|精校题库|pick_teacher_question|search_teacher_bank|老师练习|原题/.test(
      combinedSearchText,
    );

  if (wantsTeacherBank) {
    const teacherChapterMatch = combinedSearchText
      .toUpperCase()
      .match(/\b(U0[1-9]|U10|BIO|CROSS)\b/);
    const teacherChapter = teacherChapterMatch ? teacherChapterMatch[1] : 'ALL';
    const inferredCategory = /计算|定量/.test(combinedSearchText)
      ? 'calculation'
      : /推导|证明/.test(combinedSearchText)
        ? 'derivation'
        : /案例|background/i.test(combinedSearchText)
          ? 'case'
          : /论述|开放/.test(combinedSearchText)
            ? 'essay'
            : /设计/.test(combinedSearchText)
              ? 'design'
              : /前沿|大模型|llm|具身/i.test(combinedSearchText)
                ? 'frontier'
                : /概念|辨析/.test(combinedSearchText)
                  ? 'concept'
                  : 'ALL';
    const askedTeacherNums = session.messages
      .map((m) => m.quiz?.teacherQuestionNumber)
      .filter((n): n is number => typeof n === 'number');

    const searchTeacherRes = executeAgentTool(
      {
        id: `demo-tc-t1-${Date.now()}`,
        name: 'search_teacher_bank',
        arguments: {
          chapterCode: requestedTeacherNum ? 'ALL' : teacherChapter,
          category: requestedTeacherNum ? 'ALL' : inferredCategory,
          query: requestedTeacherNum ? `Q${requestedTeacherNum}` : '',
          onlyUnmastered: true,
          limit: 6,
        },
      },
      ctx,
    );
    traces.push(searchTeacherRes.trace);

    const pickTeacherRes = executeAgentTool(
      {
        id: `demo-tc-t2-${Date.now()}`,
        name: 'pick_teacher_question',
        arguments: {
          questionNumber: requestedTeacherNum,
          chapterCode: requestedTeacherNum ? 'ALL' : teacherChapter,
          category: requestedTeacherNum ? 'ALL' : inferredCategory,
          onlyUnmastered: true,
          excludeNumbers: askedTeacherNums,
          seed: askedTeacherNums.length + (requestedTeacherNum ?? 7),
        },
      },
      ctx,
    );
    traces.push(pickTeacherRes.trace);

    const pickedQuiz = pickTeacherRes.emittedQuiz;
    const teacherIntro = pickedQuiz
      ? `${mediaAck}我已通过 Agent 工具链检索**老师 1,044 题精校练习库**，并为你直接抽出了原题 **${pickedQuiz.title}**（所属模块：**${pickedQuiz.chapterCode}**）。\n\n请你先不看答案，在下方卡片里写出关键公式与分步推导（支持 LaTeX 与拍照粘贴手写推导），点击「核对答案」即可对照精校版参考答案，或点击「发给 Agent 点评并追问」让我逐步纠偏：`
      : `${mediaAck}我检索了老师 1,044 精校题库，但当前筛选条件未命中可用题目，请尝试换一个章节或题型。`;

    return {
      content: `${teacherIntro}${footer}`,
      toolTraces: traces,
      quiz: pickedQuiz,
    };
  }

  // Step 1: Always inspect overview or targeted data via real tools
  const overviewRes = executeAgentTool(
    { id: `demo-tc-1-${Date.now()}`, name: 'get_learning_overview', arguments: {} },
    ctx,
  );
  traces.push(overviewRes.trace);

  const mistakesRes = executeAgentTool(
    {
      id: `demo-tc-2-${Date.now()}`,
      name: 'get_mistakes',
      arguments: { status: 'active', limit: 5 },
    },
    ctx,
  );
  traces.push(mistakesRes.trace);

  const weakFormulaRes = executeAgentTool(
    {
      id: `demo-tc-3-${Date.now()}`,
      name: 'get_weak_formulas',
      arguments: { limit: 6 },
    },
    ctx,
  );
  traces.push(weakFormulaRes.trace);

  // If user is submitting a quiz answer in offline demo mode, provide contextual coaching + next question
  const alreadyAskedTitles = new Set(
    session.messages.map((m) => m.quiz?.title).filter((t): t is string => Boolean(t)),
  );

  // Find a real exercise from user's active mistakes or frontier chapter
  const activeMistakes = Object.values(ctx.learningState.mistakes).filter(
    (m) => m.status === 'active',
  );

  let chosenChapter = ctx.chapters[0];
  let chosenExercise = chosenChapter?.exercises[0];

  const codeMatch = combinedSearchText.toUpperCase().match(/\bU(?:0[1-9]|1[0-9])\b/);

  if (activeMistakes.length > 0 && (lower.includes('错题') || (!alreadyAskedTitles.size && !codeMatch))) {
    const m = activeMistakes[0];
    const ch = ctx.chapters.find((c) => c.id === m.chapterId);
    const ex = ch?.exercises.find((e) => e.id === m.exerciseId);
    if (ch && ex) {
      chosenChapter = ch;
      chosenExercise = ex;
    }
  } else {
    // Pick an exercise matching mentioned chapter code (including in uploaded text attachments) or an unasked choice exercise
    const poolChapters = codeMatch
      ? ctx.chapters.filter((c) => c.code.toUpperCase() === codeMatch[0])
      : ctx.chapters;
    const candidates = (poolChapters.length > 0 ? poolChapters : ctx.chapters).flatMap((ch) =>
      ch.exercises.map((ex) => ({ ch, ex })),
    );
    const preferred =
      candidates.find(
        ({ ex }) =>
          (ex.type === 'choice' || ex.type === 'multi') && !alreadyAskedTitles.has(ex.title),
      ) ??
      candidates.find(({ ex }) => !alreadyAskedTitles.has(ex.title)) ??
      candidates[0];
    if (preferred) {
      chosenChapter = preferred.ch;
      chosenExercise = preferred.ex;
    }
  }

  let emittedQuiz: AgentQuizPayload | undefined;
  if (chosenChapter && chosenExercise) {
    const quizArgs: Record<string, unknown> = {
      kind:
        chosenExercise.type === 'choice' || chosenExercise.type === 'multi'
          ? chosenExercise.type
          : 'short',
      chapterCode: chosenChapter.code,
      unitId: chosenExercise.unitId,
      title: chosenExercise.title,
      prompt: chosenExercise.prompt,
      options: chosenExercise.options,
      correctOptionIds: chosenExercise.correctOptionIds,
      referenceAnswer: chosenExercise.referenceAnswer,
      hint: chosenExercise.hint,
      explanation: chosenExercise.referenceAnswer,
    };

    const quizRes = executeAgentTool(
      {
        id: `demo-tc-4-${Date.now()}`,
        name: 'create_practice_quiz',
        arguments: quizArgs,
      },
      ctx,
    );
    traces.push(quizRes.trace);
    emittedQuiz = quizRes.emittedQuiz;
  }

  const isAnswerFeedback = userText.includes('我对互动题');
  const intro = isAnswerFeedback
    ? `${mediaAck}我已结合你的作答与全局学情记录（活跃错题 **${activeMistakes.length}** 道）完成复盘：\n\n- 如果上一题出现偏差，核心在于先核对**公式成立前提与变量定义**，再代入边界极值验证。\n- 为继续巩固你的记忆链条，我从 **${chosenChapter?.code ?? 'U01'}** 挑选了一道新的靶向变式题，请直接作答：`
    : `${mediaAck}我已通过本地 Agent 工具链实时检索了你的全局学情（共 **${ctx.chapters.length}** 章、活跃错题 **${activeMistakes.length}** 道）以及尚未牢记的核心公式。\n\n为了让你最快拿到反馈、暴露薄弱环节，我已从 **${chosenChapter?.code ?? 'U01'} · ${chosenChapter?.title ?? ''}** 生成了一道互动靶向题（展开上方「Agent 执行轨迹」可查看本次检索的原始学情数据）：`;

  return {
    content: `${intro}${footer}`,
    toolTraces: traces,
    quiz: emittedQuiz,
  };
}

export function sanitizeAgentSessionsForStorage(
  sessions: AgentSession[],
  options?: {
    maxSessions?: number;
    keepImagesInLatestSessions?: number;
    keepBinaryAttachments?: boolean;
    maxTextAttachmentChars?: number;
  },
): AgentSession[] {
  const maxSessions = options?.maxSessions ?? 12;
  const keepImagesInLatest = options?.keepImagesInLatestSessions ?? 4;
  const keepBinaryAttachments = options?.keepBinaryAttachments ?? false;
  const maxTextAttachmentChars = options?.maxTextAttachmentChars ?? 60_000;

  return sessions.slice(0, maxSessions).map((sess, idx) => ({
    ...sess,
    messages: sess.messages.map((msg) => {
      const keepImages = idx < keepImagesInLatest;
      const sanitizedAttachments = msg.attachments?.map((att) => {
        if (att.kind === 'pdf' && !keepBinaryAttachments) {
          return {
            ...att,
            dataUrl: undefined,
            storageStripped: true,
          };
        }
        if (att.kind === 'text' && att.textContent && att.textContent.length > maxTextAttachmentChars) {
          return {
            ...att,
            textContent: att.textContent.slice(0, maxTextAttachmentChars),
          };
        }
        return att;
      });

      // Avoid duplicating large base64 dataUrl strings on annotatedImages when imageId references a user image
      const sanitizedAnnotatedImages = msg.annotatedImages?.map((ann) => ({
        ...ann,
        imageDataUrl: keepImages ? undefined : undefined,
      }));

      return {
        ...msg,
        isStreaming: false,
        images: keepImages ? msg.images : undefined,
        attachments: sanitizedAttachments,
        annotatedImages: sanitizedAnnotatedImages,
      };
    }),
  }));
}

export function loadAgentSessions(): AgentSession[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(AGENT_SESSIONS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    let anyMigrated = false;
    const loaded = parsed
      .filter(
        (s): s is AgentSession =>
          Boolean(s && typeof s === 'object' && typeof s.id === 'string' && Array.isArray(s.messages)),
      )
      .map((s) => {
        const res = migrateAgentSession(s);
        if (res.migrated) anyMigrated = true;
        return res.session;
      });
    if (anyMigrated) {
      saveAgentSessions(loaded);
    }
    return loaded;
  } catch {
    return [];
  }
}

export function saveAgentSessions(sessions: AgentSession[]): void {
  if (typeof window === 'undefined') return;
  const attempts = [
    sanitizeAgentSessionsForStorage(sessions, {
      keepImagesInLatestSessions: 4,
      keepBinaryAttachments: true,
      maxTextAttachmentChars: 60_000,
    }),
    sanitizeAgentSessionsForStorage(sessions, {
      keepImagesInLatestSessions: 2,
      keepBinaryAttachments: false,
      maxTextAttachmentChars: 24_000,
    }),
    sanitizeAgentSessionsForStorage(sessions, {
      keepImagesInLatestSessions: 0,
      keepBinaryAttachments: false,
      maxTextAttachmentChars: 8_000,
    }),
    sanitizeAgentSessionsForStorage(sessions, {
      maxSessions: 6,
      keepImagesInLatestSessions: 0,
      keepBinaryAttachments: false,
      maxTextAttachmentChars: 2_000,
    }),
  ];

  for (const candidate of attempts) {
    try {
      window.localStorage.setItem(AGENT_SESSIONS_STORAGE_KEY, JSON.stringify(candidate));
      return;
    } catch {
      // Retry with leaner payload if localStorage quota is exceeded
    }
  }
}
