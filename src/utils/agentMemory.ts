import type { ChatMessageInput } from './aiClient';
import type { ImageAttachment } from '../types/learning';
import type {
  AgentContextBudget,
  AgentMemorySummary,
  AgentMessage,
  AgentQuizPayload,
  AgentSession,
  AgentToolTrace,
} from '../types/agent';
import {
  AGENT_TOOL_DEFINITIONS,
  executeAgentTool,
  parseLenientJsonObject,
  type AgentToolContext,
} from './agentTools';
import {
  formatAttachmentsForPrompt,
  formatFileSize,
  type FileAttachment,
} from './fileAttachments';

export const AGENT_SESSIONS_STORAGE_KEY = 'infosci_agent_sessions_v1';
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
    summarizedThroughIndex: 0,
    autoCompact: true,
    compactThresholdMessages: DEFAULT_COMPACT_THRESHOLD_MESSAGES,
    keepRecentMessages: DEFAULT_KEEP_RECENT_MESSAGES,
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
  if (msg.toolTraces && msg.toolTraces.length > 0) {
    const compactTraces = msg.toolTraces
      .map((t) => `[工具 ${t.name} -> ${t.summary}]`)
      .join(' ');
    parts.push(compactTraces);
  }
  if (msg.content.trim()) {
    parts.push(msg.content.trim());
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
    parts.push(
      `[已出互动题：${msg.quiz.chapterCode} · ${msg.quiz.title} | 题干：${msg.quiz.prompt.slice(0, 140)}]`,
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
    '你可以先自主调用本地工具查看全局学情、错题记录、知识点与薄弱公式，也可以生成互动题目卡片。',
    '需要调用工具时，请输出一个或多个 <tool_call>{"name":"工具名","arguments":{...}}</tool_call> 标签（严格 JSON，公式里的反斜杠请双写如 "\\\\log_2"）。',
    '当你输出了 <tool_call> 且等待检索结果时，先不要编造数据，等待系统返回 <tool_result> 后再继续教学或出题。',
    '只有当信息已足够直接回复学生时，才输出最终面向学生的中文教学回复（此时不要再输出无意义的检索工具）。',
    '',
    '【可用工具列表】',
    toolSpec,
    '',
    '【教学风格与出题规范】',
    '1. 首次诊断或学生问“我哪里薄弱/给我出题”时，优先调用 get_learning_overview 或 get_mistakes / get_weak_formulas 获取真实数据，再针对最关键考点调用 create_practice_quiz 或 pick_teacher_question 生成 1 道高质量互动题。',
    '2. 应用已内置经公式与排版校对的【老师 1,044 题练习题库】（覆盖 U01–U10、BIO 生物信息与搜索、CROSS 跨章综合，共 7 类题型）。当学生要求从老师题库抽题、指定题号（如 Q534）、或练习特定章节/题型原题时，直接调用 search_teacher_bank / pick_teacher_question 抽取原题，不要自己凭空改写原题干。',
    '3. 调用 create_practice_quiz 或 pick_teacher_question 后，对话正文只做简短背景引导与审题提示，严禁在正文里直接泄露标准答案！',
    '4. 当学生提交作答后：先精准肯定正确部分或指出具体哪一步/哪个条件出错，再用 1 个追问或变式题巩固。',
    '5. 所有数学公式必须使用规范 LaTeX：行内用 $...$，独立块用 $$...$$，语言简洁清晰、有教学节奏感。',
  ].join('\n');
}

/**
 * Build the exact LLM message array using ONLY the compressed memory summary + un-summarized tail messages.
 * Older messages before `session.summarizedThroughIndex` are intentionally NOT sent raw.
 */
export function buildAgentModelMessages(
  session: AgentSession,
  intraTurnMessages: ChatMessageInput[] = [],
): ChatMessageInput[] {
  const result: ChatMessageInput[] = [
    { role: 'system', content: buildAgentSystemPrompt() },
  ];

  if (session.memorySummary) {
    result.push({
      role: 'system',
      content: `${serializeMemorySummaryForPrompt(session.memorySummary)}\n\n请基于以上长期记忆延续教学，避免重复已经确认掌握的简单题，重点攻坚未解决的薄弱点。`,
    });
  }

  const safeIdx = Math.max(0, Math.min(session.summarizedThroughIndex, session.messages.length));
  const recentMessages = session.messages.slice(safeIdx);

  for (const msg of recentMessages) {
    if (msg.isError) continue;
    const baseParts: string[] = [];
    if (msg.toolTraces && msg.toolTraces.length > 0) {
      baseParts.push(
        msg.toolTraces.map((t) => `[工具 ${t.name} -> ${t.summary}]`).join(' '),
      );
    }
    if (msg.content.trim()) {
      baseParts.push(msg.content.trim());
    }
    if (msg.quiz) {
      baseParts.push(
        `[已出互动题：${msg.quiz.chapterCode} · ${msg.quiz.title} | 题干：${msg.quiz.prompt.slice(0, 140)}]`,
      );
    }
    const content = baseParts.join('\n');
    const hasMedia =
      (msg.images && msg.images.length > 0) || (msg.attachments && msg.attachments.length > 0);
    if (!content && !hasMedia) continue;

    result.push({
      role: msg.role,
      content,
      images: msg.images && msg.images.length > 0 ? msg.images : undefined,
      attachments: msg.attachments && msg.attachments.length > 0 ? msg.attachments : undefined,
    });
  }

  for (const extra of intraTurnMessages) {
    result.push(extra);
  }

  return result;
}

/**
 * Select the slice of messages eligible for compaction while keeping the latest `keepRecentMessages` verbatim.
 */
export function getCompactionSlice(
  session: AgentSession,
  forceAllExceptTwo = false,
): {
  messagesToCompact: AgentMessage[];
  nextSummarizedThroughIndex: number;
} {
  const keepCount = forceAllExceptTwo
    ? Math.min(2, Math.max(0, session.messages.length - 1))
    : Math.max(1, session.keepRecentMessages || DEFAULT_KEEP_RECENT_MESSAGES);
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
    '\n\n> 当前为**本地离线演练模式**（工具检索与出题均为真实课程与学情数据）。点击右上角「AI 接口配置」接入本地 Ollama 或云端模型后，可获得深度自由追问、图片/PDF 多模态识别与模型级记忆压缩。';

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

      return {
        ...msg,
        isStreaming: false,
        images: keepImages ? msg.images : undefined,
        attachments: sanitizedAttachments,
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
    return parsed
      .filter(
        (s): s is AgentSession =>
          Boolean(s && typeof s === 'object' && typeof s.id === 'string' && Array.isArray(s.messages)),
      )
      .map((s) => ({
        ...s,
        messages: s.messages.map((m) => ({ ...m, isStreaming: false })),
      }));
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
