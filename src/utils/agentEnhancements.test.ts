import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILT_IN_CHAPTERS } from '../data/chapters';
import type { LearningState } from '../types/learning';
import {
  detectSimulatedToolCallLines,
  executeAgentTool,
  stripSimulatedToolCallLines,
  type AgentToolContext,
} from './agentTools';
import {
  buildAgentModelMessages,
  createAgentSession,
  CURRENT_AGENT_CAPABILITIES_VERSION,
  migrateAgentSession,
  runOfflineDemoAgentTurn,
} from './agentMemory';
import {
  buildDeterministicLearnerProfile,
  mergeLearnerProfile,
} from './learnerProfile';
import {
  applyBlackboardUpdate,
  clampBlackboardHeight,
  clampFontSizePx,
  clampVisualScalePct,
  computeAnnotatedImageMaxHeight,
  computeDiagramDimensions,
  computePlotDimensions,
  DEFAULT_AGENT_CHAT_FONT_SIZE,
  DEFAULT_BLACKBOARD_HEIGHT,
  DEFAULT_VISUAL_SCALE_PCT,
  getBlackboardHistory,
  MAX_TUTOR_FONT_SIZE,
  MAX_VISUAL_SCALE_PCT,
  MIN_BLACKBOARD_HEIGHT,
  MIN_TUTOR_FONT_SIZE,
  MIN_VISUAL_SCALE_PCT,
  serializeBlackboardForPrompt,
  stepBlackboardVersion,
  switchBlackboardVersion,
} from './blackboard';
import { TEACHER_QUESTIONS } from './teacherBank';

function buildBaseToolContext(): AgentToolContext {
  const learningState: LearningState = {
    completedUnitIds: [BUILT_IN_CHAPTERS[0].units[0].id],
    attempts: {},
    feynmanNotes: {},
    reviewCards: {},
    mistakes: {},
    studyStreakDays: 1,
    lastStudyDate: '2026-12-23',
  };
  return {
    chapters: BUILT_IN_CHAPTERS,
    learningState,
    formulaMastery: {},
    examRecords: {},
    teacherBankProgress: {},
    learnerProfile: null,
    blackboard: null,
    nowMs: 1_750_000_000_000,
  };
}

test('pick_teacher_question returns full verbatim prompt AND full proofread answer to the model', () => {
  const ctx = buildBaseToolContext();
  const targetQuestion = TEACHER_QUESTIONS.find((q) => q.number === 534) ?? TEACHER_QUESTIONS[0];
  assert.ok(targetQuestion, 'Teacher question bank must be non-empty');

  const outcome = executeAgentTool(
    {
      id: 'tc-pick-1',
      name: 'pick_teacher_question',
      arguments: { questionId: targetQuestion.id },
    },
    ctx,
  );

  assert.equal(outcome.trace.ok, true);
  assert.ok(outcome.emittedQuiz, 'pick_teacher_question should emit a quiz card');
  assert.equal(outcome.emittedQuiz?.prompt, targetQuestion.prompt);
  assert.equal(outcome.emittedQuiz?.referenceAnswer, targetQuestion.answer);

  // Critical guarantee: trace.output fed back to the LLM MUST include both full prompt and full answer
  assert.ok(
    outcome.trace.output.includes('【完整原题题干】'),
    'trace.output should contain full question header',
  );
  assert.ok(
    outcome.trace.output.includes(targetQuestion.prompt),
    'trace.output should contain verbatim question prompt',
  );
  assert.ok(
    outcome.trace.output.includes('【精校参考解答'),
    'trace.output should contain full solution header',
  );
  assert.ok(
    outcome.trace.output.includes(targetQuestion.answer),
    'trace.output should contain verbatim proofread answer',
  );
});

test('search_teacher_bank includes both question snippet and reference answer summary', () => {
  const ctx = buildBaseToolContext();
  const outcome = executeAgentTool(
    {
      id: 'tc-search-1',
      name: 'search_teacher_bank',
      arguments: { query: '互信息', limit: 3 },
    },
    ctx,
  );

  assert.equal(outcome.trace.ok, true);
  assert.ok(
    outcome.trace.output.includes('参考解答摘要：'),
    'search_teacher_bank should expose reference answer summaries',
  );
});

test('buildAgentModelMessages preserves full quiz prompt + referenceAnswer and injects learnerProfile + blackboard', () => {
  const session = createAgentSession('测试会话');
  const longPrompt = '设随机变量 $X, Y, Z$ 构成马尔可夫链 $X \\to Y \\to Z$，'.repeat(8) + '请证明数据处理不等式 $I(X;Z) \\le I(X;Y)$ 并给出等号成立条件。';
  const fullRefAnswer = '由互信息链式法则 $I(X;Y,Z)=I(X;Y)+I(X;Z\\mid Y)=I(X;Z)+I(X;Y\\mid Z)$，结合条件独立性 $I(X;Z\\mid Y)=0$ 得证。';

  session.blackboard = applyBlackboardUpdate(
    null,
    {
      mode: 'replace',
      title: '互信息与马尔可夫链关键结论',
      content: '- 数据处理不等式：$I(X;Z) \\le I(X;Y)$\n- 链式法则：$I(X;Y,Z) = I(X;Y) + I(X;Z\\mid Y)$',
    },
    1_750_000_000_000,
  );

  session.messages.push(
    {
      id: 'u1',
      role: 'user',
      content: '给我出一道数据处理不等式题',
      timestamp: 1000,
    },
    {
      id: 'a1',
      role: 'assistant',
      content: '请尝试完成下面这道推导题：',
      timestamp: 2000,
      quiz: {
        id: 'q-dpi',
        kind: 'short',
        chapterCode: 'U02',
        title: '数据处理不等式证明',
        prompt: longPrompt,
        referenceAnswer: fullRefAnswer,
        explanation: '注意给出等号成立条件 $I(X;Y\\mid Z)=0$。',
      },
    },
    {
      id: 'u2',
      role: 'user',
      content: '我写完了，帮我批改一下！',
      timestamp: 3000,
    },
  );

  const profile = mergeLearnerProfile(
    null,
    {
      progressSummary: '已完成 1 个核心单元，正在主攻 U02 互信息。',
      knownPoints: ['U01 香农熵基础定义'],
      weakPoints: ['数据处理不等式等号条件'],
      unlearnedPoints: ['U08 卡尔曼滤波'],
      studyRecommendations: ['先补齐 U02 链式法则推导'],
    },
    {
      mode: 'replace',
      source: 'agent',
      now: 1_750_000_000_000,
    },
  );

  const modelMessages = buildAgentModelMessages(session, [], profile);
  const systemContents = modelMessages
    .filter((m) => m.role === 'system')
    .map((m) => m.content)
    .join('\n');
  const assistantHistory = modelMessages.find((m) => m.role === 'assistant')?.content ?? '';

  assert.ok(systemContents.includes('跨会话学生长期学情画像'), 'system prompt should inject learnerProfile');
  assert.ok(systemContents.includes('数据处理不等式等号条件'), 'system prompt should contain weak points');
  assert.ok(systemContents.includes('AI 导师黑板'), 'system prompt should inject blackboard');
  assert.ok(systemContents.includes('I(X;Z) \\le I(X;Y)'), 'system prompt should contain blackboard formulas');

  assert.ok(assistantHistory.includes(longPrompt), 'follow-up history must keep full untruncated quiz prompt');
  assert.ok(assistantHistory.includes(fullRefAnswer), 'follow-up history must keep full quiz referenceAnswer');
});

test('update_learner_memory merges cleanly and resolves known vs unlearned/weak contradictions', () => {
  const ctx = buildBaseToolContext();
  const initial = buildDeterministicLearnerProfile(ctx);
  assert.ok(initial.knownPoints.length >= 1, 'deterministic profile should detect completed unit');
  assert.ok(initial.unlearnedPoints.length >= 1, 'deterministic profile should detect unlearned units');

  const outcome = executeAgentTool(
    {
      id: 'tc-mem-1',
      name: 'update_learner_memory',
      arguments: {
        mode: 'merge',
        progressSummary: 'U01 与 U02 互信息已熟练掌握，下一步攻克信道容量。',
        knownPoints: ['KL 散度非负性'],
        weakPoints: ['KL 散度非负性', '信道容量对称性计算'],
        unlearnedPoints: ['KL 散度非负性', '率失真函数 $R(D)$'],
        studyRecommendations: ['刷 3 道 BSC/BEC 信道容量计算题'],
      },
    },
    { ...ctx, learnerProfile: initial },
  );

  assert.equal(outcome.trace.ok, true);
  assert.ok(outcome.updatedLearnerProfile);
  assert.ok(outcome.updatedLearnerProfile!.knownPoints.includes('KL 散度非负性'));
  assert.ok(
    !outcome.updatedLearnerProfile!.unlearnedPoints.includes('KL 散度非负性'),
    'known item should be automatically removed from unlearnedPoints',
  );
  assert.ok(
    !outcome.updatedLearnerProfile!.weakPoints.includes('KL 散度非负性'),
    'known item should be automatically removed from weakPoints',
  );
  assert.ok(outcome.updatedLearnerProfile!.weakPoints.includes('信道容量对称性计算'));
});

test('update_blackboard supports replace, append with deduplication, and clear', () => {
  const ctx = buildBaseToolContext();

  const r1 = executeAgentTool(
    {
      id: 'tc-bb-1',
      name: 'update_blackboard',
      arguments: {
        mode: 'replace',
        title: '香农熵核心结论',
        content: '- 离散熵：$H(X) = -\\sum p(x)\\log_2 p(x)$',
      },
    },
    ctx,
  );
  assert.equal(r1.trace.ok, true);
  assert.equal(r1.blackboardUpdated, true);
  assert.equal(r1.updatedBlackboard?.version, 1);
  assert.equal(r1.updatedBlackboard?.title, '香农熵核心结论');

  // Append a new conclusion
  const r2 = executeAgentTool(
    {
      id: 'tc-bb-2',
      name: 'update_blackboard',
      arguments: {
        mode: 'append',
        content: '- 互信息：$I(X;Y) = H(X) - H(X\\mid Y)$',
      },
    },
    { ...ctx, blackboard: r1.updatedBlackboard },
  );
  assert.equal(r2.updatedBlackboard?.version, 2);
  assert.ok(r2.updatedBlackboard?.content.includes('离散熵'));
  assert.ok(r2.updatedBlackboard?.content.includes('互信息'));

  // Appending identical content should not duplicate it
  const r2Dup = applyBlackboardUpdate(
    r2.updatedBlackboard ?? null,
    { mode: 'append', content: '- 互信息：$I(X;Y) = H(X) - H(X\\mid Y)$' },
    1_750_000_005_000,
  );
  assert.equal(
    r2Dup?.content.split('互信息').length,
    2,
    'duplicate append should not repeat existing content',
  );

  // Serialize for prompt
  const serialized = serializeBlackboardForPrompt(r2.updatedBlackboard ?? null);
  assert.ok(serialized.includes('香农熵核心结论'));
  assert.ok(serialized.includes('v2'));

  // Clear blackboard
  const r3 = executeAgentTool(
    {
      id: 'tc-bb-3',
      name: 'update_blackboard',
      arguments: { mode: 'clear' },
    },
    { ...ctx, blackboard: r2.updatedBlackboard },
  );
  assert.equal(r3.blackboardUpdated, true);
  assert.equal(r3.updatedBlackboard, null);
});

test('runOfflineDemoAgentTurn handles learner profile evaluation and blackboard updates deterministically', () => {
  const ctx = buildBaseToolContext();
  const session = createAgentSession('离线测试');

  const evalRes = runOfflineDemoAgentTurn(
    '请评估我的学习进度和薄弱点并更新长期记忆',
    ctx,
    session,
  );
  assert.ok(evalRes.updatedLearnerProfile, 'offline evaluation should return updatedLearnerProfile');
  assert.ok(
    evalRes.toolTraces.some((t) => t.name === 'update_learner_memory'),
    'offline evaluation should execute update_learner_memory tool',
  );

  const bbRes = runOfflineDemoAgentTurn(
    '请把本节关键公式和结论写到黑板上',
    ctx,
    session,
  );
  assert.equal(bbRes.blackboardUpdated, true);
  assert.ok(bbRes.updatedBlackboard?.content.includes('H(X)'), 'offline blackboard should write formulas');
  assert.ok(
    bbRes.toolTraces.some((t) => t.name === 'update_blackboard'),
    'offline blackboard turn should execute update_blackboard tool',
  );
});

test('migrateAgentSession upgrades legacy tight thresholds, backfills teacher bank Q&A, and injects anti-inertia directive', () => {
  const q534 = TEACHER_QUESTIONS.find((q) => q.number === 534)!;
  const legacySession = {
    id: 'legacy-1',
    title: '之前的 U10 老对话',
    createdAt: 1000,
    updatedAt: 2000,
    messages: [
      { id: 'u1', role: 'user' as const, content: '给我出 Q534', timestamp: 1000 },
      {
        id: 'a1',
        role: 'assistant' as const,
        content: '这是 Q534：',
        timestamp: 1500,
        quiz: {
          id: 'old-q534',
          kind: 'short' as const,
          chapterCode: 'U10',
          title: '老师题库 Q534',
          prompt: 'truncated prompt...',
          referenceAnswer: '',
          explanation: '',
        },
      },
      { id: 'u2', role: 'user' as const, content: '继续下一问', timestamp: 2000 },
    ],
    memorySummary: null,
    summarizedThroughIndex: 0,
    autoCompact: true,
    compactThresholdMessages: 12,
    keepRecentMessages: 4,
  };

  const { session: migrated, migrated: didMigrate } = migrateAgentSession(legacySession);
  assert.equal(didMigrate, true);
  assert.equal(migrated.capabilitiesVersion, CURRENT_AGENT_CAPABILITIES_VERSION);
  assert.equal(migrated.pendingCapabilitySync, true);
  assert.equal(migrated.blackboard, null);
  assert.equal(migrated.compactThresholdMessages, 40, 'legacy 6-round threshold should upgrade to 20 rounds');
  assert.equal(migrated.keepRecentMessages, 12, 'legacy 2-round keep should upgrade to 6 rounds');
  assert.equal(migrated.messages[1].quiz?.prompt, q534.prompt, 'should backfill full verbatim prompt');
  assert.equal(migrated.messages[1].quiz?.referenceAnswer, q534.answer, 'should backfill full proofread answer');

  // Verify larger custom thresholds are preserved on migration
  const customLargeLegacy = {
    ...legacySession,
    id: 'legacy-large',
    compactThresholdMessages: 100,
    keepRecentMessages: 20,
  };
  const { session: migratedLarge } = migrateAgentSession(customLargeLegacy);
  assert.equal(migratedLarge.compactThresholdMessages, 100);
  assert.equal(migratedLarge.keepRecentMessages, 20);

  // Verify buildAgentModelMessages injects anti-inertia system upgrade directive right before the newest user message
  const modelMsgs = buildAgentModelMessages(migrated);
  const upgradeIdx = modelMsgs.findIndex(
    (m) => m.role === 'system' && m.content.includes('老对话已升级至最新版 AI 导师'),
  );
  const lastUserIdx = modelMsgs.map((m) => m.role).lastIndexOf('user');
  assert.ok(upgradeIdx > 0, 'should inject legacy upgrade system directive');
  assert.equal(upgradeIdx, lastUserIdx - 1, 'upgrade directive should sit immediately before the latest user message');

  // Verify offline 1-click legacy sync updates BOTH blackboard and learnerProfile
  const ctx = buildBaseToolContext();
  const syncRes = runOfflineDemoAgentTurn(
    '请回顾老对话，沉淀到黑板与长期记忆',
    ctx,
    migrated,
  );
  assert.equal(syncRes.blackboardUpdated, true);
  assert.ok(syncRes.updatedBlackboard?.content.includes('U10'));
  assert.ok(syncRes.updatedLearnerProfile, 'legacy sync should also update learner profile');
});

test('clampBlackboardHeight respects min bound, workspace-proportional max bound, and invalid input fallback', () => {
  assert.equal(clampBlackboardHeight(40, 820), MIN_BLACKBOARD_HEIGHT);
  assert.equal(clampBlackboardHeight(320, 820), 320);
  assert.equal(clampBlackboardHeight(9999, 820), Math.round(820 * 0.72));
  assert.equal(clampBlackboardHeight(Number.NaN, 820), DEFAULT_BLACKBOARD_HEIGHT);
  assert.equal(clampBlackboardHeight(500), 500);
});

test('blackboard version history preserves prior revisions and switches non-destructively between versions', () => {
  // Start with a legacy v1 board (no history field)
  const legacyV1 = {
    title: '模板5·率失真',
    content: '- 率失真函数：$R(D) = \\min I(X;\\hat{X})$',
    updatedAt: 1000,
    version: 1,
  };

  // Replace with v2 (e.g. moving to a new question)
  const v2 = applyBlackboardUpdate(
    legacyV1,
    {
      mode: 'replace',
      title: '模板6·Fisher 信息与 CRB',
      content: '- 得分函数：$s_\\theta(x) = \\partial_\\theta \\ln p_\\theta(x)$',
    },
    2000,
  )!;
  assert.equal(v2.version, 2);
  assert.equal(getBlackboardHistory(v2).snapshots.length, 2);
  assert.equal(getBlackboardHistory(v2).activeIndex, 1);

  // Append to create v3
  const v3 = applyBlackboardUpdate(
    v2,
    {
      mode: 'append',
      content: '- CRB 下界：$\\mathrm{Var}(\\hat{\\theta}) \\ge 1/I_n(\\theta)$',
    },
    3000,
  )!;
  assert.equal(v3.version, 3);
  assert.equal(getBlackboardHistory(v3).snapshots.length, 3);

  // Step back twice: v3 -> v2 -> v1
  const backToV2 = stepBlackboardVersion(v3, -1);
  assert.equal(backToV2.version, 2);
  assert.equal(backToV2.title, '模板6·Fisher 信息与 CRB');
  assert.ok(!backToV2.content.includes('CRB 下界'));

  const backToV1 = stepBlackboardVersion(backToV2, -1);
  assert.equal(backToV1.version, 1);
  assert.equal(backToV1.title, '模板5·率失真');
  assert.ok(backToV1.content.includes('R(D)'));
  assert.ok(
    serializeBlackboardForPrompt(backToV1).includes('查看历史板书 v1'),
    'prompt serialization should note when student is viewing an earlier board',
  );

  // Boundary clamp at index 0
  assert.equal(stepBlackboardVersion(backToV1, -1).version, 1);

  // Switching forward restores v3 cleanly
  const backToV3 = switchBlackboardVersion(backToV1, 2);
  assert.equal(backToV3.version, 3);
  assert.ok(backToV3.content.includes('CRB 下界'));

  // Updating while viewing v1 preserves v1..v3 and creates v4 as latest
  const v4 = applyBlackboardUpdate(
    backToV1,
    {
      mode: 'replace',
      title: '模板7·MDL 最小描述长度',
      content: '- 理想码长：$L(x) = -\\log_2 p(x)$',
    },
    4000,
  )!;
  assert.equal(v4.version, 4);
  assert.equal(getBlackboardHistory(v4).snapshots.length, 4);
  assert.equal(getBlackboardHistory(v4).activeIndex, 3);
  assert.equal(stepBlackboardVersion(v4, -1).version, 3);
});

test('clampFontSizePx clamps values cleanly within supported range and handles NaN', () => {
  assert.equal(clampFontSizePx(6, DEFAULT_AGENT_CHAT_FONT_SIZE), MIN_TUTOR_FONT_SIZE);
  assert.equal(clampFontSizePx(40, DEFAULT_AGENT_CHAT_FONT_SIZE), MAX_TUTOR_FONT_SIZE);
  assert.equal(clampFontSizePx(16.6, DEFAULT_AGENT_CHAT_FONT_SIZE), 17);
  assert.equal(clampFontSizePx(Number.NaN, DEFAULT_AGENT_CHAT_FONT_SIZE), DEFAULT_AGENT_CHAT_FONT_SIZE);
});

test('visual scale helpers clamp range and keep default plots compact on wide viewports', () => {
  assert.equal(clampVisualScalePct(10), MIN_VISUAL_SCALE_PCT);
  assert.equal(clampVisualScalePct(400), MAX_VISUAL_SCALE_PCT);
  assert.equal(clampVisualScalePct(Number.NaN), DEFAULT_VISUAL_SCALE_PCT);
  assert.equal(clampVisualScalePct(84.6), 85);

  // Single-panel plot at 100% stays at crisp 560px stage (608px card) rather than stretching full-width
  const singleDefault = computePlotDimensions(100, false);
  assert.equal(singleDefault.stageMaxWidthPx, 560);
  assert.equal(singleDefault.cardMaxWidthPx, 608);

  // Compact 70% shrinks stage while keeping card readable for header/sliders
  const singleSmall = computePlotDimensions(70, false);
  assert.equal(singleSmall.stageMaxWidthPx, 392);
  assert.equal(singleSmall.cardMaxWidthPx, 440);

  // Multi-column plot scales wider than single-panel
  const multiDefault = computePlotDimensions(100, true);
  assert.equal(multiDefault.stageMaxWidthPx, 920);
  assert.ok(multiDefault.cardMaxWidthPx > singleDefault.cardMaxWidthPx);

  // Diagram and annotated image scale proportionally
  const diagSm = computeDiagramDimensions(70);
  const diagLg = computeDiagramDimensions(135);
  assert.ok(diagSm.maxHeightPx < diagLg.maxHeightPx);
  assert.ok(computeAnnotatedImageMaxHeight(70) < computeAnnotatedImageMaxHeight(135));
});

test('detectSimulatedToolCallLines catches fake [工具 ...] lines and buildAgentModelMessages never poisons assistant history with [工具 ...]', () => {
  const fakeReply = `[工具 update_blackboard -> 已重写黑板「U08·傅里叶变换与采样速记（修复版）」(v10)]\n\n黑板已修复，原因是公式里的竖线。`;
  const detected = detectSimulatedToolCallLines(fakeReply);
  assert.deepEqual(detected, ['update_blackboard']);
  assert.equal(stripSimulatedToolCallLines(fakeReply), '黑板已修复，原因是公式里的竖线。');

  // Ordinary prose brackets must NOT trigger false positives
  assert.deepEqual(detectSimulatedToolCallLines('这里引用 [参考文献 1] 和 [注：采样率需满足 fs >= 2B]。'), []);

  // buildAgentModelMessages must keep role:'assistant' history free of `[工具 ... -> ...]`
  const session = createAgentSession('长对话黑板同步测试');
  session.messages.push(
    { id: 'u1', role: 'user', content: '帮我写黑板', timestamp: 1000 },
    {
      id: 'a1',
      role: 'assistant',
      content: fakeReply,
      timestamp: 2000,
      toolTraces: [
        {
          id: 'tr1',
          name: 'update_blackboard',
          label: '更新 AI 导师黑板',
          arguments: { mode: 'replace', title: 'U08' },
          summary: '已更新黑板「U08」(v7)',
          output: 'ok',
          ok: true,
          durationMs: 5,
        },
      ],
    },
    { id: 'u2', role: 'user', content: '再更新一次黑板到 v8', timestamp: 3000 },
  );

  const modelMsgs = buildAgentModelMessages(session, [], null);
  const assistantHistory = modelMsgs
    .filter((m) => m.role === 'assistant')
    .map((m) => m.content)
    .join('\n');
  const systemHistory = modelMsgs
    .filter((m) => m.role === 'system')
    .map((m) => m.content)
    .join('\n');

  assert.equal(
    assistantHistory.includes('[工具 update_blackboard'),
    false,
    'assistant history must never include [工具 ...] traces that cause LLMs to imitate fake tool calls',
  );
  assert.ok(assistantHistory.includes('黑板已修复'));
  assert.ok(
    systemHistory.includes('update_blackboard: 已更新黑板「U08」(v7)'),
    'recent real tool audit notes should live in system context instead of assistant turns',
  );
});






