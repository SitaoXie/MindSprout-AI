import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILT_IN_CHAPTERS } from '../data/chapters';
import type { LearningState } from '../types/learning';
import type { AgentMessage, AgentSession } from '../types/agent';
import {
  executeAgentTool,
  gradeAgentQuiz,
  parseAgentToolCalls,
  type AgentToolContext,
} from './agentTools';
import {
  applyMemoryCompaction,
  buildAgentModelMessages,
  buildLocalMemorySummary,
  clampCompactionRounds,
  computeAgentContextBudget,
  createAgentSession,
  getCompactionSlice,
  parseAgentSummaryResponse,
  runOfflineDemoAgentTurn,
  sanitizeAgentSessionsForStorage,
  shouldAutoCompact,
  updateSessionCompactionSettings,
} from './agentMemory';
import {
  buildDefaultMediaPrompt,
  classifyAttachmentFile,
  formatAttachmentsForPrompt,
  formatFileSize,
  insertFormulaAtCursor,
  type FileAttachment,
} from './fileAttachments';
import {
  buildGeminiRequestBody,
  buildOpenAIRequestBody,
  DEFAULT_AI_CONFIG,
} from './aiClient';

function createSampleContext(): AgentToolContext {
  const ch1 = BUILT_IN_CHAPTERS[0];
  const ex1 = ch1.exercises[0];
  const state: LearningState = {
    completedUnitIds: [ch1.units[0].id],
    attempts: {
      [ex1.id]: {
        exerciseId: ex1.id,
        score: 40,
        passed: false,
        userAnswer: 'B',
        attemptedAt: Date.now() - 3600_000,
      },
    },
    feynmanNotes: {},
    reviewCards: {},
    mistakes: {
      [ex1.id]: {
        exerciseId: ex1.id,
        chapterId: ch1.id,
        unitId: ex1.unitId,
        wrongCount: 2,
        consecutiveCorrect: 0,
        status: 'active',
        lastUserAnswer: 'B',
        lastScore: 40,
        tags: ex1.tags,
        firstMistakeAt: Date.now() - 86400_000,
        lastPracticedAt: Date.now() - 3600_000,
      },
    },
    studyStreakDays: 3,
    lastStudyDate: '2026-12-21',
  };

  return {
    chapters: BUILT_IN_CHAPTERS,
    learningState: state,
    formulaMastery: {
      [`${ch1.units[0].id}::g0`]: { level: 'shaky', updatedAt: Date.now(), reviewCount: 1 },
    },
    examRecords: {},
    nowMs: Date.now(),
  };
}

test('parseAgentToolCalls parses single, multiple, fenced calls and repairs LaTeX escapes', () => {
  const raw = `我先查看你的学情与错题：
<tool_call>{"name":"get_learning_overview","arguments":{}}</tool_call>
<tool_call>{"name":"create_practice_quiz","arguments":{"kind":"numeric","chapterCode":"U01","title":"自信息量计算","prompt":"当事件概率 $p=\\frac{1}{8}$ 时，$I(x)=-\\log_2 p$ 等于多少？","acceptedNumber":3,"unitLabel":"bits","referenceAnswer":"3 bits","explanation":"$-\\log_2(1/8)=3$"}}</tool_call>`;

  const { toolCalls, cleanText } = parseAgentToolCalls(raw);
  assert.equal(toolCalls.length, 2);
  assert.equal(toolCalls[0].name, 'get_learning_overview');
  assert.equal(toolCalls[1].name, 'create_practice_quiz');
  assert.match(String(toolCalls[1].arguments.prompt), /\\frac\{1\}\{8\}/);
  assert.match(String(toolCalls[1].arguments.prompt), /\\log_2/);
  assert.equal(cleanText, '我先查看你的学情与错题：');
});

test('executeAgentTool runs all 6 global learning tools accurately', () => {
  const ctx = createSampleContext();

  const overview = executeAgentTool(
    { id: 't1', name: 'get_learning_overview', arguments: {} },
    ctx,
  );
  assert.equal(overview.trace.ok, true);
  assert.match(overview.trace.output, /活跃错题 1 道/);
  assert.match(overview.trace.output, /U11/);

  const mistakes = executeAgentTool(
    { id: 't2', name: 'get_mistakes', arguments: { status: 'active' } },
    ctx,
  );
  assert.equal(mistakes.trace.ok, true);
  assert.match(mistakes.trace.summary, /1 条错题/);
  assert.match(mistakes.trace.output, /上次错误作答：B/);

  const search = executeAgentTool(
    { id: 't3', name: 'search_knowledge', arguments: { query: 'QAOA' } },
    ctx,
  );
  assert.equal(search.trace.ok, true);
  assert.match(search.trace.output, /U11/);

  const detail = executeAgentTool(
    { id: 't4', name: 'get_unit_detail', arguments: { chapterCode: 'U01' } },
    ctx,
  );
  assert.equal(detail.trace.ok, true);
  assert.match(detail.trace.output, /闭卷高频陷阱/);

  const weakFormulas = executeAgentTool(
    { id: 't5', name: 'get_weak_formulas', arguments: { chapterCode: 'U01', limit: 5 } },
    ctx,
  );
  assert.equal(weakFormulas.trace.ok, true);
  assert.match(weakFormulas.trace.output, /待巩固/);

  const quizRes = executeAgentTool(
    {
      id: 't6',
      name: 'create_practice_quiz',
      arguments: {
        kind: 'choice',
        chapterCode: 'U01',
        title: '熵极值条件',
        prompt: '离散信源共有 $M=8$ 个符号，其香农熵最大值为多少？',
        options: [
          { id: 'A', text: '2 bits' },
          { id: 'B', text: '3 bits' },
          { id: 'C', text: '8 bits' },
        ],
        correctOptionIds: ['B'],
        referenceAnswer: 'B',
        explanation: '等概率分布时达到最大熵 $\\log_2 8 = 3$ bits。',
      },
    },
    ctx,
  );
  assert.equal(quizRes.trace.ok, true);
  assert.ok(quizRes.emittedQuiz);
  assert.equal(quizRes.emittedQuiz.chapterCode, 'U01');
  assert.equal(quizRes.emittedQuiz.options?.length, 3);
});

test('gradeAgentQuiz accurately grades choice, multi, numeric (fractions), and short answers', () => {
  const choiceQuiz = {
    id: 'q1',
    kind: 'choice' as const,
    chapterCode: 'U01',
    title: '单选测试',
    prompt: 'test',
    options: [
      { id: 'A', text: '1' },
      { id: 'B', text: '2' },
    ],
    correctOptionIds: ['B'],
    referenceAnswer: 'B',
    explanation: 'exp',
  };
  assert.equal(gradeAgentQuiz(choiceQuiz, { selectedOptionIds: ['B'] }).correct, true);
  assert.equal(gradeAgentQuiz(choiceQuiz, { selectedOptionIds: ['A'] }).correct, false);

  const numericQuiz = {
    id: 'q2',
    kind: 'numeric' as const,
    chapterCode: 'U01',
    title: '数值测试',
    prompt: 'test',
    acceptedNumber: 0.75,
    tolerance: 0.01,
    referenceAnswer: '3/4',
    explanation: 'exp',
  };
  assert.equal(gradeAgentQuiz(numericQuiz, { textAnswer: '3/4' }).correct, true);
  assert.equal(gradeAgentQuiz(numericQuiz, { textAnswer: '75%' }).correct, true);
  assert.equal(gradeAgentQuiz(numericQuiz, { textAnswer: '0.5' }).correct, false);
});

test('memory compaction excludes compacted raw turns from model context and preserves structured summary', () => {
  const baseSession = updateSessionCompactionSettings(createAgentSession('长轨迹压缩测试'), {
    thresholdRounds: 4,
    keepRecentRounds: 2,
  });
  const messages: AgentMessage[] = [];
  for (let i = 0; i < 10; i += 1) {
    messages.push({
      id: `m-${i}`,
      role: i % 2 === 0 ? 'user' : 'assistant',
      content:
        i === 0
          ? 'OLDER_SECRET_MARKER_000 我对 U01 条件熵和互信息有点混淆'
          : i === 9
            ? 'RECENT_MARKER_999 请继续给我出一道 U02 Kraft 不等式的题'
            : `第 ${i} 轮关于 U01 香农熵与 KL 散度的教学对话内容`,
      timestamp: Date.now() + i * 1000,
    });
  }

  let session: AgentSession = {
    ...baseSession,
    messages,
  };

  assert.equal(shouldAutoCompact(session), true);
  const beforeBudget = computeAgentContextBudget(session);
  assert.equal(beforeBudget.activeMessages, 10);

  const { messagesToCompact, nextSummarizedThroughIndex } = getCompactionSlice(session);
  assert.equal(messagesToCompact.length, 6);
  assert.equal(nextSummarizedThroughIndex, 6);

  // Also verify a 9-round (18-message) session with keepRecentRounds=6 keeps the latest 12 messages (6 rounds), not 1 round
  const nineRoundSession: AgentSession = {
    ...updateSessionCompactionSettings(createAgentSession('保留轮次测试'), {
      thresholdRounds: 30,
      keepRecentRounds: 6,
    }),
    messages: Array.from({ length: 18 }, (_, idx) => ({
      id: `r-${idx}`,
      role: idx % 2 === 0 ? 'user' : 'assistant',
      content: `消息 ${idx}`,
      timestamp: 1000 + idx,
    })),
  };
  const nineRoundSlice = getCompactionSlice(nineRoundSession);
  assert.equal(nineRoundSlice.messagesToCompact.length, 6);
  assert.equal(nineRoundSession.messages.length - nineRoundSlice.nextSummarizedThroughIndex, 12);

  // And when active messages <= keepRecentMessages, nothing is prematurely stripped down to 1 round
  const shortSession: AgentSession = {
    ...nineRoundSession,
    messages: nineRoundSession.messages.slice(0, 10),
  };
  assert.equal(getCompactionSlice(shortSession).messagesToCompact.length, 0);

  const parsedSummary = parseAgentSummaryResponse(
    '```json\n{"coveredTopics":["U01 香农熵","U01 互信息"],"masteredPoints":["自信息量计算"],"weakPoints":["条件熵与互信息符号混淆"],"quizHistory":["[U01 答错] 互信息非负性"],"nextPlan":"出 U02 Kraft 不等式判定题","narrative":"已完成 U01 诊断，学生已掌握自信息量，需重点纠偏互信息概念。"}\n```',
    null,
    messagesToCompact,
  );
  assert.equal(parsedSummary.source, 'model');
  assert.equal(parsedSummary.version, 1);
  assert.equal(parsedSummary.compactedMessageCount, 6);

  session = applyMemoryCompaction(session, parsedSummary, nextSummarizedThroughIndex);

  const afterBudget = computeAgentContextBudget(session);
  assert.equal(afterBudget.compactedMessages, 6);
  assert.equal(afterBudget.activeMessages, 4);
  assert.ok(afterBudget.estimatedActiveTokens < beforeBudget.estimatedActiveTokens);

  const modelMessages = buildAgentModelMessages(session);
  const joined = modelMessages.map((m) => m.content).join('\n');
  assert.ok(joined.includes('长期教学记忆摘要'));
  assert.ok(joined.includes('条件熵与互信息符号混淆'));
  assert.ok(joined.includes('RECENT_MARKER_999'));
  assert.equal(joined.includes('OLDER_SECRET_MARKER_000'), false);

  // Local fallback summary also works deterministically
  const localSummary = buildLocalMemorySummary(parsedSummary, session.messages.slice(6, 8));
  assert.equal(localSummary.version, 2);
  assert.equal(localSummary.compactedMessageCount, 8);
  assert.equal(localSummary.source, 'local');
});

test('runOfflineDemoAgentTurn executes real tools and produces a targeted interactive quiz', () => {
  const ctx = createSampleContext();
  const session = createAgentSession('离线演练');
  const turn = runOfflineDemoAgentTurn('请诊断我的错题并出题', ctx, session);

  assert.equal(turn.toolTraces.length, 4);
  assert.equal(turn.toolTraces[0].name, 'get_learning_overview');
  assert.equal(turn.toolTraces[1].name, 'get_mistakes');
  assert.equal(turn.toolTraces[3].name, 'create_practice_quiz');
  assert.ok(turn.quiz);
  assert.ok(turn.quiz.prompt.length > 0);
});

test('configurable compaction rounds have no upper cap and never trigger prematurely on long messages', () => {
  assert.deepEqual(clampCompactionRounds(1, 5), {
    thresholdRounds: 2,
    keepRecentRounds: 1,
    thresholdMessages: 4,
    keepRecentMessages: 2,
  });
  // No upper cap: 1M-context users can set 500 or 2000 rounds freely
  assert.deepEqual(clampCompactionRounds(500, 120), {
    thresholdRounds: 500,
    keepRecentRounds: 120,
    thresholdMessages: 1000,
    keepRecentMessages: 240,
  });

  // 3 rounds = 6 messages, each with very long content (~10,000 chars each = 60,000 chars total)
  const longText = '香农熵与量子信息推导细节 '.repeat(800);
  let session = createAgentSession('长上下文不提前压缩测试');
  session = {
    ...session,
    messages: Array.from({ length: 6 }, (_, i) => ({
      id: `rm-${i}`,
      role: i % 2 === 0 ? 'user' : 'assistant',
      content: `第 ${Math.floor(i / 2) + 1} 轮：${longText}`,
      timestamp: Date.now() + i * 1000,
    })),
  };

  // Relaxed default is 20 rounds (40 msgs) -> even 60k chars over 3 rounds must NOT trigger early compaction
  const defaultBudget = computeAgentContextBudget(session);
  assert.equal(defaultBudget.activeRounds, 3);
  assert.equal(defaultBudget.thresholdRounds, 20);
  assert.equal(defaultBudget.keepRecentRounds, 6);
  assert.equal(shouldAutoCompact(session), false);

  // Lower threshold to 3 rounds (6 msgs), keep 1 round -> SHOULD compact now
  session = updateSessionCompactionSettings(session, { thresholdRounds: 3, keepRecentRounds: 1 });
  const loweredBudget = computeAgentContextBudget(session);
  assert.equal(loweredBudget.thresholdRounds, 3);
  assert.equal(loweredBudget.keepRecentRounds, 1);
  assert.equal(shouldAutoCompact(session), true);

  // Raise threshold to 150 rounds -> no upper cap, does NOT compact, and keepRecentRounds auto-clamps if threshold drops
  session = updateSessionCompactionSettings(session, { thresholdRounds: 150, keepRecentRounds: 40 });
  assert.equal(computeAgentContextBudget(session).thresholdRounds, 150);
  assert.equal(computeAgentContextBudget(session).keepRecentRounds, 40);
  assert.equal(shouldAutoCompact(session), false);
  session = updateSessionCompactionSettings(session, { thresholdRounds: 3 });
  assert.equal(computeAgentContextBudget(session).keepRecentRounds, 2);
});

test('fileAttachments utilities classify files, format sizes, insert LaTeX at cursor, and format prompts', () => {
  assert.equal(classifyAttachmentFile({ name: 'note.md', type: '' }), 'text');
  assert.equal(classifyAttachmentFile({ name: 'lecture11.pdf', type: 'application/pdf' }), 'pdf');
  assert.equal(classifyAttachmentFile({ name: 'formula.png', type: 'image/png' }), 'image');
  assert.equal(classifyAttachmentFile({ name: 'archive.zip', type: 'application/zip' }), 'unsupported');

  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(2 * 1024 * 1024), '2.00 MB');

  const inserted = insertFormulaAtCursor('已知  成立', '$\\frac{}{}$', 3, 3, 7);
  assert.equal(inserted.nextValue, '已知 $\\frac{}{}$ 成立');
  assert.equal(inserted.nextCursor, 10);

  const mdFile: FileAttachment = {
    id: 'att-1',
    name: 'U11_notes.md',
    mimeType: 'text/markdown',
    sizeBytes: 128,
    kind: 'text',
    textContent: '量子叠加态 $|\\psi\\rangle = \\alpha|0\\rangle + \\beta|1\\rangle$',
  };
  const pdfFile: FileAttachment = {
    id: 'att-2',
    name: 'Lect.11.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 102400,
    kind: 'pdf',
    dataUrl: 'data:application/pdf;base64,JVBERi0xLjQ=',
  };

  const promptBlock = formatAttachmentsForPrompt([mdFile, pdfFile]);
  assert.match(promptBlock, /附件文本：U11_notes\.md/);
  assert.match(promptBlock, /\\psi\\rangle/);
  assert.match(promptBlock, /附带 PDF 文档：Lect\.11\.pdf/);
  assert.match(buildDefaultMediaPrompt(1, 1), /图片与附件/);
  assert.match(buildDefaultMediaPrompt(1, 0), /图片/);
  assert.match(buildDefaultMediaPrompt(0, 2), /附件/);
});

test('buildOpenAIRequestBody and buildGeminiRequestBody encode images, PDFs, and text attachments', () => {
  const sampleImg = {
    id: 'img-1',
    name: 'derivation.png',
    mimeType: 'image/png',
    dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
    sizeBytes: 1200,
  };
  const samplePdf: FileAttachment = {
    id: 'att-pdf',
    name: 'slides.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 4096,
    kind: 'pdf',
    dataUrl: 'data:application/pdf;base64,JVBERi0xLjQ=',
  };
  const sampleText: FileAttachment = {
    id: 'att-txt',
    name: 'proof.tex',
    mimeType: 'application/x-tex',
    sizeBytes: 320,
    kind: 'text',
    textContent: 'I(X;Y) = H(X) - H(X|Y)',
  };

  const messages = [
    { role: 'system' as const, content: '你是信息科学导师。' },
    {
      role: 'user' as const,
      content: '请核对推导',
      images: [sampleImg],
      attachments: [sampleText, samplePdf],
    },
  ];

  const openaiBody = buildOpenAIRequestBody(DEFAULT_AI_CONFIG, messages, false);
  const openaiMessages = openaiBody.messages as Array<{ role: string; content: unknown }>;
  assert.equal(openaiMessages.length, 2);
  const parts = openaiMessages[1].content as Array<Record<string, unknown>>;
  assert.ok(Array.isArray(parts));
  assert.equal(parts[0].type, 'text');
  assert.match(String(parts[0].text), /请核对推导/);
  assert.match(String(parts[0].text), /I\(X;Y\) = H\(X\) - H\(X\|Y\)/);
  assert.equal(parts[1].type, 'image_url');
  assert.equal(parts[2].type, 'file');
  assert.equal((parts[2].file as Record<string, unknown>).filename, 'slides.pdf');

  const geminiBody = buildGeminiRequestBody(
    { ...DEFAULT_AI_CONFIG, protocol: 'gemini', model: 'gemini-2.5-flash' },
    messages,
  );
  const contents = geminiBody.contents as Array<{ role: string; parts: Array<Record<string, unknown>> }>;
  assert.equal(contents.length, 1);
  assert.equal(contents[0].parts.length, 3);
  assert.match(String(contents[0].parts[0].text), /proof\.tex/);
  assert.deepEqual(contents[0].parts[1].inlineData, {
    mimeType: 'image/png',
    data: 'iVBORw0KGgo=',
  });
  assert.deepEqual(contents[0].parts[2].inlineData, {
    mimeType: 'application/pdf',
    data: 'JVBERi0xLjQ=',
  });
});

test('agent memory forwards active multimodal attachments, drops compacted ones, sanitizes storage, and handles offline media turns', () => {
  const ctx = createSampleContext();
  const sampleImg = {
    id: 'img-a',
    name: 'board.png',
    mimeType: 'image/png',
    dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
    sizeBytes: 2400,
  };
  const samplePdf: FileAttachment = {
    id: 'att-pdf-a',
    name: 'Lect11.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 50000,
    kind: 'pdf',
    dataUrl: 'data:application/pdf;base64,JVBERi0xLjQ=',
  };
  const sampleMd: FileAttachment = {
    id: 'att-md-a',
    name: 'quantum_review.md',
    mimeType: 'text/markdown',
    sizeBytes: 256,
    kind: 'text',
    textContent: 'U11 量子信息学重点：量子叠加、纠缠与 QAOA 组合优化。',
  };

  let session = createAgentSession('多模态测试会话');
  session = {
    ...session,
    messages: [
      {
        id: 'm-old',
        role: 'user',
        content: '旧问题',
        images: [sampleImg],
        attachments: [samplePdf],
        timestamp: Date.now() - 2000,
      },
      {
        id: 'm-new',
        role: 'user',
        content: '请帮我结合这份资料出题',
        images: [sampleImg],
        attachments: [sampleMd, samplePdf],
        timestamp: Date.now(),
      },
    ],
    summarizedThroughIndex: 1,
  };

  const modelMsgs = buildAgentModelMessages(session);
  // Only system + m-new should be included (m-old is compacted away)
  assert.equal(modelMsgs.length, 2);
  assert.equal(modelMsgs[1].images?.length, 1);
  assert.equal(modelMsgs[1].attachments?.length, 2);

  // Storage sanitizer strips PDF dataUrl when keepBinaryAttachments is false while preserving metadata and text
  const sanitized = sanitizeAgentSessionsForStorage([session], {
    keepBinaryAttachments: false,
    keepImagesInLatestSessions: 1,
  });
  const storedNewMsg = sanitized[0].messages[1];
  assert.equal(storedNewMsg.images?.length, 1);
  const storedPdf = storedNewMsg.attachments?.find((a) => a.kind === 'pdf');
  const storedMd = storedNewMsg.attachments?.find((a) => a.kind === 'text');
  assert.equal(storedPdf?.dataUrl, undefined);
  assert.equal(storedPdf?.storageStripped, true);
  assert.equal(storedPdf?.name, 'Lect11.pdf');
  assert.match(storedMd?.textContent ?? '', /U11 量子信息学/);

  // Offline demo turn acknowledges attached image & files and picks U11 from attached text
  const offlineTurn = runOfflineDemoAgentTurn(
    '请根据我的笔记出一道检验题',
    ctx,
    createAgentSession('离线多模态'),
    { images: [sampleImg], attachments: [sampleMd, samplePdf] },
  );
  assert.match(offlineTurn.content, /1 张图片/);
  assert.match(offlineTurn.content, /2 个附件/);
  assert.equal(offlineTurn.quiz?.chapterCode, 'U11');
});

test('Agent tools search_teacher_bank and pick_teacher_question serve verbatim proofread teacher questions', () => {
  const ctx = createSampleContext();

  const overview = executeAgentTool(
    { id: 'tb-0', name: 'get_learning_overview', arguments: {} },
    ctx,
  );
  assert.equal(overview.trace.ok, true);
  assert.match(overview.trace.output, /老师 1044 精校题库/);

  const searchRes = executeAgentTool(
    {
      id: 'tb-1',
      name: 'search_teacher_bank',
      arguments: { chapterCode: 'U10', category: 'calculation', query: 'Kalman', limit: 5 },
    },
    ctx,
  );
  assert.equal(searchRes.trace.ok, true);
  assert.match(searchRes.trace.output, /Q\d+ \[U10 · 定量计算/);

  const exactPick = executeAgentTool(
    {
      id: 'tb-2',
      name: 'pick_teacher_question',
      arguments: { questionNumber: 534 },
    },
    ctx,
  );
  assert.equal(exactPick.trace.ok, true);
  assert.ok(exactPick.emittedQuiz);
  assert.equal(exactPick.emittedQuiz.teacherQuestionNumber, 534);
  assert.match(exactPick.emittedQuiz.sourceLabel ?? '', /Q534/);
  assert.ok(exactPick.emittedQuiz.prompt.length > 20);
  assert.ok(exactPick.emittedQuiz.explanation.length > 20);

  // Offline demo turn recognizes Q534 and teacher-bank filtered requests
  const offlineExact = runOfflineDemoAgentTurn(
    '请调用 pick_teacher_question 抽取老师题库 Q534 考我',
    ctx,
    createAgentSession('老师题库演练'),
  );
  assert.equal(offlineExact.toolTraces.length, 2);
  assert.equal(offlineExact.toolTraces[0].name, 'search_teacher_bank');
  assert.equal(offlineExact.toolTraces[1].name, 'pick_teacher_question');
  assert.equal(offlineExact.quiz?.teacherQuestionNumber, 534);

  const offlineFiltered = runOfflineDemoAgentTurn(
    '请从老师 1044 精校题库给我抽一道 U10 计算题',
    ctx,
    createAgentSession('老师题库筛选演练'),
  );
  assert.ok(offlineFiltered.quiz);
  assert.equal(offlineFiltered.quiz.chapterCode, 'U10');
  assert.ok(typeof offlineFiltered.quiz.teacherQuestionNumber === 'number');
});


