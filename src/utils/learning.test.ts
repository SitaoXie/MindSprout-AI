import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDueReminderSummary,
  createReviewCard,
  DAY_MS,
  estimateRetention,
  findAttachedExercisesForReviewCard,
  getCognitiveBoundaryRecommendations,
  scheduleReview,
} from './srs.ts';
import {
  analyzeMistakeWeaknesses,
  buildTargetedDrillQueue,
  gradeObjectiveExercise,
  MISTAKE_GRADUATION_STREAK,
  recordExerciseOutcome,
} from './mistakes.ts';
import {
  buildAlternateOpenAIChatUrl,
  buildGeminiModelsUrl,
  buildGeminiRequestBody,
  buildGeminiStreamUrl,
  buildOllamaTagsUrl,
  buildOpenAIChatUrl,
  buildOpenAIModelsUrl,
  buildOpenAIRequestBody,
  DEFAULT_AI_CONFIG,
  isAIConfigReady,
  isLocalOrPrivateUrl,
  normalizeBaseUrl,
  parseAIGradeResponse,
  parseModelsResponse,
  parseOpenAIRawBody,
  parseThinkingContent,
} from './aiClient.ts';
import { isPrivateOrReservedIp, validateProxyTargetUrl } from './proxyValidation.ts';
import { parseDataUrl } from './imageInput.ts';
import {
  createChatSession,
  deleteChatSession,
  deriveSessionTitle,
  getLatestSessionForUnit,
  groupSessionsByChapter,
  sanitizeSessionsForStorage,
  updateSessionMessages,
} from './chatHistory.ts';
import {
  AUTO_COLLAPSE_TOC_WIDTH,
  clampAISidebarWidth,
  computeWorkspaceLayoutMetrics,
  DEFAULT_AI_SIDEBAR_WIDTH,
  MAX_AI_SIDEBAR_WIDTH,
  MIN_AI_SIDEBAR_WIDTH,
} from './workspaceLayout.ts';
import { getCustomChapterTemplate, validateCustomChapter } from './curriculumLoader.ts';
import { computeSineAliasing, simulateKalman1D } from './signalLab.ts';
import {
  cleanAcademicJargon,
  extractFormalSectionTitles,
  normalizeStudyFlowMode,
  orderUnitInlineExercises,
} from './studyFlow.ts';
import {
  computeNextAutoScrollLock,
  isNearBottom,
  shouldDetachAutoScrollOnWheel,
} from './chatScroll.ts';
import { buildHuffmanWalkthrough, computeGaussianFusion, computeQubitObservables } from './visualMath.ts';
import { CHAPTER_GUIDES } from '../data/chapterGuides.ts';
import { getUnitGuide } from '../data/unitGuides.ts';
import { BUILT_IN_CHAPTERS } from '../data/chapters/index.ts';
import type { Chapter, Exercise, LearningState } from '../types/learning.ts';

test('SM-2 scheduleReview advances intervals on good/easy ratings and resets on lapse', () => {
  const t0 = 1_700_000_000_000;
  let card = createReviewCard({
    id: 'u1',
    kind: 'unit',
    chapterId: 'ch01',
    targetId: 'u1',
    title: '熵与自信息',
    prompt: '解释熵的含义',
    answerSummary: '平均自信息',
    now: t0,
  });

  card = scheduleReview(card, 2, t0 + DAY_MS);
  assert.equal(card.repetitions, 1);
  assert.equal(card.intervalDays, 1);

  card = scheduleReview(card, 2, t0 + 2 * DAY_MS);
  assert.equal(card.repetitions, 2);
  assert.equal(card.intervalDays, 4);

  card = scheduleReview(card, 3, t0 + 6 * DAY_MS);
  assert.equal(card.repetitions, 3);
  assert.ok(card.intervalDays > 10);

  // Lapse resets repetition count and shortens interval to 6h (0.25 day)
  card = scheduleReview(card, 0, t0 + 20 * DAY_MS);
  assert.equal(card.repetitions, 0);
  assert.equal(card.lapses, 1);
  assert.equal(card.intervalDays, 0.25);
});

test('estimateRetention monotonically decays with elapsed time', () => {
  const t0 = 1_700_000_000_000;
  const card = createReviewCard({
    id: 'u1',
    kind: 'unit',
    chapterId: 'ch01',
    targetId: 'u1',
    title: 'KL散度',
    prompt: 'KL性质',
    answerSummary: '非负非对称',
    now: t0,
    initialIntervalDays: 2,
  });

  const r0 = estimateRetention(card, t0);
  const r1 = estimateRetention(card, t0 + DAY_MS);
  const r3 = estimateRetention(card, t0 + 3 * DAY_MS);
  assert.equal(r0, 1);
  assert.ok(r1 < r0 && r3 < r1);
});

test('mistake auto-collection captures wrong answers and graduates after consecutive wins', () => {
  const ex: Exercise = {
    id: 'ex-kl',
    chapterId: 'ch02',
    unitId: 'ch02-u2',
    type: 'choice',
    difficulty: 2,
    title: 'KL散度对称性',
    prompt: '以下哪项成立？',
    options: [
      { id: 'A', text: '对称' },
      { id: 'B', text: '非负但不一定对称' },
    ],
    correctOptionIds: ['B'],
    referenceAnswer: 'B',
    rubricPoints: ['非负', '非对称'],
    hint: '看定义',
    tags: ['KL散度', '基本不等式'],
  };

  let state: LearningState = {
    completedUnitIds: [],
    attempts: {},
    feynmanNotes: {},
    reviewCards: {},
    mistakes: {},
    studyStreakDays: 1,
    lastStudyDate: '2026-10-01',
  };

  const wrongGrade = gradeObjectiveExercise(ex, ['A']);
  assert.equal(wrongGrade.passed, false);

  state = recordExerciseOutcome(state, ex, {
    userAnswer: 'A',
    score: wrongGrade.score,
    now: 1000,
  });

  assert.equal(state.mistakes['ex-kl'].status, 'active');
  assert.equal(state.mistakes['ex-kl'].wrongCount, 1);
  assert.ok(state.reviewCards['mistake:ex-kl'], 'Should create rescue SRS card');
  assert.ok(
    state.reviewCards['mistake:ex-kl'].prompt.includes('**A.** 对称') &&
      state.reviewCards['mistake:ex-kl'].prompt.includes('**B.** 非负但不一定对称'),
    'Objective mistake review card should include formatted options',
  );

  const weaknesses = analyzeMistakeWeaknesses(state.mistakes);
  assert.equal(weaknesses[0].tag, 'KL散度');

  // First correct drill keeps active with streak = 1
  state = recordExerciseOutcome(state, ex, { userAnswer: 'B', score: 100, now: 2000 });
  assert.equal(state.mistakes['ex-kl'].consecutiveCorrect, 1);
  assert.equal(state.mistakes['ex-kl'].status, 'active');

  // Second consecutive correct graduates mistake
  state = recordExerciseOutcome(state, ex, { userAnswer: 'B', score: 100, now: 3000 });
  assert.equal(state.mistakes['ex-kl'].consecutiveCorrect, MISTAKE_GRADUATION_STREAK);
  assert.equal(state.mistakes['ex-kl'].status, 'mastered');

  const sampleChapter: Chapter = {
    id: 'ch02',
    order: 2,
    moduleId: 'foundations',
    moduleTitle: '模块一',
    code: 'CH 02',
    title: '信息度量',
    subtitle: '',
    prerequisites: [],
    slides: [],
    units: [],
    exercises: [ex],
  };
  assert.equal(buildTargetedDrillQueue([sampleChapter], state.mistakes).length, 0);
});

test('parseThinkingContent extracts closed, streaming partial, and external reasoning cleanly', () => {
  const full = parseThinkingContent('<think>第一步用Log-Sum不等式</think>\n所以 $D(p\\|q)\\ge 0$。');
  assert.equal(full.thinking, '第一步用Log-Sum不等式');
  assert.equal(full.content, '所以 $D(p\\|q)\\ge 0$。');
  assert.equal(full.isInsideThink, false);

  const midStream = parseThinkingContent('<think>正在检查严格正条件...');
  assert.equal(midStream.thinking, '正在检查严格正条件...');
  assert.equal(midStream.content, '');
  assert.equal(midStream.isInsideThink, true);

  const deepseekStyle = parseThinkingContent('结论：$C=1-h_b(\\epsilon)$', '由BSC对称性，均匀输入极大化互信息');
  assert.equal(deepseekStyle.thinking, '由BSC对称性，均匀输入极大化互信息');
  assert.equal(deepseekStyle.content, '结论：$C=1-h_b(\\epsilon)$');
});

test('parseAIGradeResponse parses fenced JSON and computes pass status', () => {
  const raw = '```json\n{"score": 84, "masteryGap": "已抓住非负性与支撑集条件", "strengths": ["推导严密"], "weaknesses": ["可补充等号成立条件"], "idealAnswerSummary": "利用 $\\\\ln a \\\\le a-1$", "suggestedNextStep": "练习Log-Sum不等式"}\n```';
  const result = parseAIGradeResponse(raw, '内部思考链');
  assert.equal(result.score, 84);
  assert.equal(result.passed, true);
  assert.equal(result.thinking, '内部思考链');
  assert.equal(result.strengths[0], '推导严密');
});

test('URL builders handle trailing slashes cleanly', () => {
  assert.equal(
    buildOpenAIChatUrl('http://localhost:11434/v1/'),
    'http://localhost:11434/v1/chat/completions',
  );
  assert.equal(
    buildOpenAIChatUrl('http://localhost:11434/v1/chat/completions'),
    'http://localhost:11434/v1/chat/completions',
  );
  assert.equal(
    buildGeminiStreamUrl('https://generativelanguage.googleapis.com/v1beta/', 'gemini-2.5-flash', 'KEY123'),
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse&key=KEY123',
  );
});

test('validateCustomChapter accepts starter template and rejects incomplete payload', () => {
  const tpl = JSON.parse(getCustomChapterTemplate());
  const ok = validateCustomChapter(tpl, 10);
  assert.equal(ok.valid, true);
  assert.equal(ok.chapter?.id, 'ch11-custom-topic');
  assert.equal(ok.chapter?.units.length, 1);

  const bad = validateCustomChapter({ title: '', units: [] }, 10);
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.length >= 2);
});

test('cognitive boundary recommender prioritizes active mistakes over unlearned frontier units', () => {
  const chapters: Chapter[] = [
    {
      id: 'ch01',
      order: 1,
      moduleId: 'foundations',
      moduleTitle: '模块一',
      code: 'CH 01',
      title: '导论',
      subtitle: '',
      prerequisites: [],
      slides: [],
      units: [
        {
          id: 'u1',
          title: '香农框架',
          subtitle: '',
          difficulty: 1,
          estimatedMinutes: 8,
          oneLiner: '',
          intuition: '',
          formalContent: '',
          boundaryTraps: [],
          feynmanPrompt: '',
          feynmanRubric: [],
          tags: [],
        },
        {
          id: 'u2',
          title: '自信息',
          subtitle: '',
          difficulty: 1,
          estimatedMinutes: 8,
          oneLiner: '',
          intuition: '',
          formalContent: '',
          boundaryTraps: [],
          feynmanPrompt: '',
          feynmanRubric: [],
          tags: [],
        },
      ],
      exercises: [],
    },
  ];
  const state: LearningState = {
    completedUnitIds: ['u1'],
    attempts: {},
    feynmanNotes: {},
    reviewCards: {},
    mistakes: {
      ex1: {
        exerciseId: 'ex1',
        chapterId: 'ch01',
        unitId: 'u1',
        wrongCount: 2,
        consecutiveCorrect: 0,
        status: 'active',
        lastUserAnswer: 'A',
        lastScore: 0,
        tags: ['香农框架'],
        firstMistakeAt: 100,
        lastPracticedAt: 100,
      },
    },
    studyStreakDays: 1,
    lastStudyDate: '2026-10-01',
  };

  const recs = getCognitiveBoundaryRecommendations(chapters, state, 1000, 3);
  assert.equal(recs[0].unitId, 'u1');
  assert.equal(recs[0].category, 'mistake-urgent');
  assert.equal(recs[1].unitId, 'u2');
  assert.equal(recs[1].category, 'frontier-next');
});

test('model discovery URL builders and response parsers handle OpenAI, Ollama, and Gemini formats', () => {
  assert.equal(buildOpenAIModelsUrl('http://localhost:11434/v1/'), 'http://localhost:11434/v1/models');
  assert.equal(
    buildOpenAIModelsUrl('https://api.deepseek.com/v1/chat/completions'),
    'https://api.deepseek.com/v1/models',
  );
  assert.equal(buildOllamaTagsUrl('http://localhost:11434/v1/'), 'http://localhost:11434/api/tags');
  assert.equal(
    buildGeminiModelsUrl('https://generativelanguage.googleapis.com/v1beta/', 'K1'),
    'https://generativelanguage.googleapis.com/v1beta/models?key=K1',
  );

  const openaiModels = parseModelsResponse('openai', {
    data: [{ id: 'deepseek-reasoner', owned_by: 'deepseek' }, { id: 'deepseek-chat' }],
  });
  assert.equal(openaiModels.length, 2);
  assert.equal(openaiModels[0].id, 'deepseek-chat');

  const ollamaModels = parseModelsResponse('openai', {
    models: [{ name: 'qwen3:8b' }, { name: 'deepseek-r1:8b' }],
  });
  assert.equal(ollamaModels.length, 2);
  assert.equal(ollamaModels[0].id, 'deepseek-r1:8b');

  const geminiModels = parseModelsResponse('gemini', {
    models: [
      { name: 'models/gemini-2.5-flash', displayName: 'Gemini 2.5 Flash', supportedGenerationMethods: ['generateContent'] },
      { name: 'models/text-embedding-004', supportedGenerationMethods: ['embedContent'] },
    ],
  });
  assert.equal(geminiModels.length, 1);
  assert.equal(geminiModels[0].id, 'gemini-2.5-flash');
});

test('thinkingEffort maps accurately to OpenAI reasoning_effort and Gemini thinkingConfig', () => {
  const msgs = [{ role: 'user' as const, content: 'Prove KL >= 0' }];

  const defaultOpenAI = buildOpenAIRequestBody({ ...DEFAULT_AI_CONFIG, thinkingEffort: 'default' }, msgs);
  assert.equal('reasoning_effort' in defaultOpenAI, false);

  const highOpenAI = buildOpenAIRequestBody({ ...DEFAULT_AI_CONFIG, thinkingEffort: 'high' }, msgs);
  assert.equal(highOpenAI.reasoning_effort, 'high');

  const offOpenAI = buildOpenAIRequestBody({ ...DEFAULT_AI_CONFIG, thinkingEffort: 'off' }, msgs);
  assert.equal(offOpenAI.reasoning_effort, 'none');

  const highGemini = buildGeminiRequestBody(
    { ...DEFAULT_AI_CONFIG, protocol: 'gemini', thinkingEffort: 'high' },
    msgs,
  ) as { generationConfig: { thinkingConfig?: { thinkingBudget: number; includeThoughts?: boolean } } };
  assert.equal(highGemini.generationConfig.thinkingConfig?.thinkingBudget, 12288);
  assert.equal(highGemini.generationConfig.thinkingConfig?.includeThoughts, true);

  const offGemini = buildGeminiRequestBody(
    { ...DEFAULT_AI_CONFIG, protocol: 'gemini', thinkingEffort: 'off' },
    msgs,
  ) as { generationConfig: { thinkingConfig?: { thinkingBudget: number } } };
  assert.equal(offGemini.generationConfig.thinkingConfig?.thinkingBudget, 0);
});

test('due reminder summary and attached review exercises link mistakes and unit mini-practice', () => {
  const t0 = 1_700_000_000_000;
  const ex1: Exercise = {
    id: 'ex-1',
    chapterId: 'ch02',
    unitId: 'u1',
    type: 'choice',
    difficulty: 1,
    title: '熵的非负性',
    prompt: '离散熵满足？',
    options: [{ id: 'A', text: '非负' }],
    correctOptionIds: ['A'],
    referenceAnswer: 'A',
    rubricPoints: [],
    hint: '',
    tags: ['熵'],
  };
  const ex2: Exercise = {
    id: 'ex-2',
    chapterId: 'ch02',
    unitId: 'u1',
    type: 'proof',
    difficulty: 3,
    title: '证明题',
    prompt: '证明之',
    referenceAnswer: '略',
    rubricPoints: [],
    hint: '',
    tags: ['熵'],
  };
  const ch: Chapter = {
    id: 'ch02',
    order: 2,
    moduleId: 'm1',
    moduleTitle: '阶段一',
    code: 'U02',
    title: '信息度量',
    subtitle: '',
    prerequisites: [],
    slides: [],
    units: [],
    exercises: [ex2, ex1],
  };

  const dueMistakeCard = createReviewCard({
    id: 'mistake:ex-2',
    kind: 'mistake',
    chapterId: 'ch02',
    targetId: 'ex-2',
    title: '错题回炉 · 证明题',
    prompt: '证明之',
    answerSummary: '略',
    now: t0 - DAY_MS,
    initialIntervalDays: 0.25,
  });
  const futureUnitCard = createReviewCard({
    id: 'u1',
    kind: 'unit',
    chapterId: 'ch02',
    targetId: 'u1',
    title: '熵概念',
    prompt: '讲透熵',
    answerSummary: '平均自信息',
    now: t0,
    initialIntervalDays: 2,
  });

  const state: LearningState = {
    completedUnitIds: ['u1'],
    attempts: {},
    feynmanNotes: {},
    reviewCards: { 'mistake:ex-2': dueMistakeCard, u1: futureUnitCard },
    mistakes: {
      'ex-2': {
        exerciseId: 'ex-2',
        chapterId: 'ch02',
        unitId: 'u1',
        wrongCount: 1,
        consecutiveCorrect: 0,
        status: 'active',
        lastUserAnswer: '',
        lastScore: 40,
        tags: ['熵'],
        firstMistakeAt: t0 - DAY_MS,
        lastPracticedAt: t0 - DAY_MS,
      },
    },
    studyStreakDays: 1,
    lastStudyDate: '2026-12-02',
  };

  const summary = buildDueReminderSummary(state.reviewCards, state.mistakes, t0);
  assert.equal(summary.dueTotal, 1);
  assert.equal(summary.dueMistakeCount, 1);
  assert.equal(summary.nextDueAt, t0 + 2 * DAY_MS);

  const attachedForMistake = findAttachedExercisesForReviewCard(dueMistakeCard, [ch], state);
  assert.equal(attachedForMistake.length, 1);
  assert.equal(attachedForMistake[0].exercise.id, 'ex-2');
  assert.equal(attachedForMistake[0].source, 'exact-mistake');

  const attachedForUnit = findAttachedExercisesForReviewCard(futureUnitCard, [ch], state, 2);
  assert.equal(attachedForUnit.length, 2);
  assert.equal(attachedForUnit[0].exercise.id, 'ex-2'); // Active mistake prioritized first
  assert.equal(attachedForUnit[0].source, 'unit-mistake');
  assert.equal(attachedForUnit[1].exercise.id, 'ex-1');
  assert.equal(attachedForUnit[1].source, 'unit-practice');
});

test('built-in curriculum meets closed-book exam fidelity, micro-unit split, scaffold, and sandbox invariants', () => {
  assert.equal(BUILT_IN_CHAPTERS.length, 11);
  assert.deepEqual(
    BUILT_IN_CHAPTERS.map((ch) => ch.code),
    ['U01', 'U02', 'U03', 'U04', 'U05', 'U06', 'U07', 'U08', 'U09', 'U10', 'U11'],
  );

  const u01 = BUILT_IN_CHAPTERS.find((c) => c.code === 'U01')!;
  const u02 = BUILT_IN_CHAPTERS.find((c) => c.code === 'U02')!;
  const u04 = BUILT_IN_CHAPTERS.find((c) => c.code === 'U04')!;
  const u07 = BUILT_IN_CHAPTERS.find((c) => c.code === 'U07')!;
  const u09 = BUILT_IN_CHAPTERS.find((c) => c.code === 'U09')!;
  const u10 = BUILT_IN_CHAPTERS.find((c) => c.code === 'U10')!;
  const u11 = BUILT_IN_CHAPTERS.find((c) => c.code === 'U11')!;

  assert.equal(u02.units.length, 4, 'U02 should be split into 4 micro-units');
  assert.ok(
    u02.units.some((u) => u.id === 'ch02-u3'),
    'U02 should preserve ch02-u3 ID for backward compatibility',
  );
  assert.equal(u04.units.length, 3, 'U04 should be split into 3 micro-units');
  assert.equal(u09.units.length, 3, 'U09 should be split into 3 micro-units');
  assert.equal(u10.units.length, 3, 'U10 should be split into 3 micro-units');
  assert.equal(u11.units.length, 3, 'U11 should be split into 3 micro-units');

  const totalUnits = BUILT_IN_CHAPTERS.reduce((sum, ch) => sum + ch.units.length, 0);
  const totalExercises = BUILT_IN_CHAPTERS.reduce((sum, ch) => sum + ch.exercises.length, 0);
  assert.equal(totalUnits, 28);
  assert.ok(totalExercises >= 53, `Expected >= 53 exercises, got ${totalExercises}`);

  // No stale Ch03/Ch04/Ch06/Ch07 cross-references in U01
  const u01Text = JSON.stringify(u01);
  assert.equal(/Ch0[3467]/i.test(u01Text), false, 'U01 must not contain stale Ch03/Ch04/Ch06/Ch07 references');

  // Interactive sandbox placement
  const u02Widgets = u02.units.map((u) => u.widgetId).filter(Boolean);
  assert.ok(u02Widgets.includes('kl-asymmetry'), 'U02 should include kl-asymmetry sandbox');
  assert.equal(u02Widgets.includes('entropy-bsc'), false, 'U02 must not spoil BSC capacity');

  const u04Widgets = u04.units.map((u) => u.widgetId).filter(Boolean);
  assert.ok(u04Widgets.includes('entropy-bsc'), 'U04 should include entropy-bsc sandbox');

  const u07Widgets = u07.units.map((u) => u.widgetId).filter(Boolean);
  assert.ok(u07Widgets.includes('mdl-tradeoff'), 'U07 should include mdl-tradeoff sandbox');

  const u09Widgets = u09.units.map((u) => u.widgetId).filter(Boolean);
  assert.ok(u09Widgets.includes('sampling-aliasing'), 'U09 should include sampling-aliasing sandbox');

  const u10Widgets = u10.units.map((u) => u.widgetId).filter(Boolean);
  assert.ok(u10Widgets.includes('kalman-1d'), 'U10 should include kalman-1d sandbox');

  const u11Widgets = u11.units.map((u) => u.widgetId).filter(Boolean);
  assert.ok(u11Widgets.includes('quantum-qubit'), 'U11 should include quantum-qubit sandbox');

  // Every unit has workedExample + memoryCards; every exercise references a real unit in its chapter; no original PDFs shipped
  for (const ch of BUILT_IN_CHAPTERS) {
    assert.equal(ch.slides.length, 0, `Built-in chapter ${ch.code} must not expose original slide PDFs`);
    const unitIds = new Set(ch.units.map((u) => u.id));
    for (const u of ch.units) {
      assert.ok(u.workedExample, `Unit ${u.id} missing workedExample`);
      assert.ok(
        (u.workedExample?.steps.length ?? 0) >= 2,
        `Unit ${u.id} workedExample should have >= 2 steps`,
      );
      assert.ok(u.workedExample!.takeaway.trim().length > 0, `Unit ${u.id} workedExample missing takeaway`);
      assert.ok(
        (u.memoryCards?.length ?? 0) >= 2,
        `Unit ${u.id} should have >= 2 formula memoryCards`,
      );
    }
    for (const ex of ch.exercises) {
      assert.equal(ex.chapterId, ch.id, `Exercise ${ex.id} has mismatched chapterId`);
      assert.ok(unitIds.has(ex.unitId), `Exercise ${ex.id} references unknown unitId ${ex.unitId}`);
    }
  }
});

test('validateCustomChapter preserves optional workedExample and memoryCards scaffolds', () => {
  const tpl = JSON.parse(getCustomChapterTemplate());
  tpl.units[0].workedExample = {
    title: '奈奎斯特最低采样率计算',
    question: '带宽为 4 kHz 的实带限信号，无失真采样频率至少为多少？',
    steps: [
      '确定最高频率：$f_{\\max} = 4\\text{ kHz}$',
      '应用采样定理：$f_s > 2 f_{\\max} = 8\\text{ kHz}$',
    ],
    takeaway: '临界采样需要理想低通滤波器。',
  };
  tpl.units[0].memoryCards = [
    { name: '奈奎斯特条件', formula: 'f_s > 2 f_{\\max}', condition: '带限实信号' },
  ];

  const res = validateCustomChapter(tpl, 8);
  assert.equal(res.valid, true);
  assert.equal(res.chapter?.units[0].workedExample?.steps.length, 2);
  assert.equal(res.chapter?.units[0].memoryCards?.length, 1);
  assert.equal(res.chapter?.units[0].memoryCards?.[0].name, '奈奎斯特条件');
});

test('URL normalization, smart /v1 completion, and flexible config readiness handle real curl endpoints', () => {
  assert.equal(normalizeBaseUrl('localhost:11434/v1/'), 'http://localhost:11434/v1');
  assert.equal(normalizeBaseUrl('api.relay.example.com'), 'https://api.relay.example.com');
  assert.equal(buildOpenAIChatUrl('http://localhost:11434'), 'http://localhost:11434/v1/chat/completions');
  assert.equal(buildOpenAIChatUrl('https://relay.example.com'), 'https://relay.example.com/v1/chat/completions');
  assert.equal(buildOpenAIChatUrl('https://ark.cn-beijing.volces.com/api/v3'), 'https://ark.cn-beijing.volces.com/api/v3/chat/completions');
  assert.equal(buildOpenAIChatUrl('https://relay.example.com/v1/models'), 'https://relay.example.com/v1/chat/completions');
  assert.equal(buildOpenAIModelsUrl('http://localhost:11434'), 'http://localhost:11434/v1/models');
  assert.equal(
    buildAlternateOpenAIChatUrl('https://relay.example.com/v1/chat/completions'),
    'https://relay.example.com/chat/completions',
  );
  assert.equal(
    buildAlternateOpenAIChatUrl('https://relay.example.com/chat/completions'),
    'https://relay.example.com/v1/chat/completions',
  );

  assert.equal(isLocalOrPrivateUrl('http://localhost:11434/v1'), true);
  assert.equal(isLocalOrPrivateUrl('http://192.168.1.20:8000/v1'), true);
  assert.equal(isLocalOrPrivateUrl('https://api.deepseek.com/v1'), false);

  // Custom keyless relay should be allowed even if preset is 'openai'
  assert.equal(
    isAIConfigReady({
      ...DEFAULT_AI_CONFIG,
      preset: 'openai',
      baseUrl: 'https://my-campus-relay.edu.cn/v1',
      apiKey: '',
      model: 'qwen3-32b',
    }),
    true,
  );
  // Official OpenAI host still requires an API key
  assert.equal(
    isAIConfigReady({
      ...DEFAULT_AI_CONFIG,
      preset: 'openai',
      baseUrl: 'https://api.openai.com/v1',
      apiKey: '',
      model: 'gpt-4o-mini',
    }),
    false,
  );
});

test('parseOpenAIRawBody parses plain JSON, unterminated SSE, HTTP 200 error objects, and Ollama NDJSON', () => {
  const plainJson = JSON.stringify({
    choices: [{ message: { content: [{ type: 'text', text: '香农熵 $H(X)$' }], reasoning_content: '先看定义' } }],
  });
  const parsedJson = parseOpenAIRawBody(plainJson);
  assert.equal(parsedJson.content, '香农熵 $H(X)$');
  assert.equal(parsedJson.thinking, '先看定义');

  const http200Error = JSON.stringify({ error: { message: 'Invalid model ID' } });
  const parsedErr = parseOpenAIRawBody(http200Error);
  assert.equal(parsedErr.errorMessage, 'Invalid model ID');

  const unterminatedSse =
    'data: {"choices":[{"delta":{"reasoning":"步1"}}]}\n' +
    'data: {"choices":[{"delta":{"content":"结论 OK"}}]}';
  const parsedSse = parseOpenAIRawBody(unterminatedSse);
  assert.equal(parsedSse.thinking, '步1');
  assert.equal(parsedSse.content, '结论 OK');

  const ollamaNdjson =
    '{"message":{"thinking":"检查前提","content":""}}\n{"message":{"content":"通过"}}';
  const parsedOllama = parseOpenAIRawBody(ollamaNdjson);
  assert.equal(parsedOllama.thinking, '检查前提');
  assert.equal(parsedOllama.content, '通过');
});

test('validateProxyTargetUrl enforces strict SSRF and AI-endpoint path allowlisting', () => {
  assert.equal(validateProxyTargetUrl('https://api.deepseek.com/v1/chat/completions').valid, true);
  assert.equal(validateProxyTargetUrl('https://relay.example.com/v1/models').valid, true);
  assert.equal(
    validateProxyTargetUrl(
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:streamGenerateContent?alt=sse',
    ).valid,
    true,
  );

  // Reject loopback, private LAN, cloud metadata, non-http schemes, and non-AI paths
  assert.equal(validateProxyTargetUrl('http://localhost:11434/v1/chat/completions').valid, false);
  assert.equal(validateProxyTargetUrl('http://127.0.0.1:8000/v1/models').valid, false);
  assert.equal(validateProxyTargetUrl('http://169.254.169.254/v1/models').valid, false);
  assert.equal(validateProxyTargetUrl('http://metadata.google.internal/v1/models').valid, false);
  assert.equal(validateProxyTargetUrl('http://192.168.1.5:8000/v1/chat/completions').valid, false);
  assert.equal(validateProxyTargetUrl('file:///etc/passwd').valid, false);
  assert.equal(validateProxyTargetUrl('https://example.com/admin/secret').valid, false);
  assert.equal(isPrivateOrReservedIp('::ffff:127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('::ffff:169.254.169.254'), true);
  assert.equal(isPrivateOrReservedIp('8.8.8.8'), false);
});

test('multimodal request builders format OpenAI image_url and Gemini inlineData cleanly', () => {
  const sampleImg = {
    id: 'img-1',
    name: 'draft.png',
    mimeType: 'image/png',
    dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
  };

  const parsed = parseDataUrl(sampleImg.dataUrl);
  assert.deepEqual(parsed, { mimeType: 'image/png', base64: 'iVBORw0KGgo=' });
  assert.equal(parseDataUrl('not-a-data-url'), null);

  const openaiBody = buildOpenAIRequestBody(DEFAULT_AI_CONFIG, [
    { role: 'system', content: '你是导师' },
    { role: 'user', content: '请检查手写公式', images: [sampleImg] },
  ]) as { messages: Array<{ role: string; content: unknown }> };

  assert.equal(openaiBody.messages[0].content, '你是导师');
  assert.ok(Array.isArray(openaiBody.messages[1].content));
  const parts = openaiBody.messages[1].content as Array<Record<string, unknown>>;
  assert.equal(parts[0].type, 'text');
  assert.equal(parts[1].type, 'image_url');
  assert.deepEqual(parts[1].image_url, { url: sampleImg.dataUrl });

  const geminiBody = buildGeminiRequestBody(
    { ...DEFAULT_AI_CONFIG, protocol: 'gemini' },
    [{ role: 'user', content: '请批改', images: [sampleImg] }],
  ) as { contents: Array<{ parts: Array<Record<string, unknown>> }> };

  assert.deepEqual(geminiBody.contents[0].parts[0], { text: '请批改' });
  assert.deepEqual(geminiBody.contents[0].parts[1], {
    inlineData: { mimeType: 'image/png', data: 'iVBORw0KGgo=' },
  });
});

test('parseAIGradeResponse repairs unescaped single-backslash LaTeX commands inside JSON', () => {
  // Single backslashes like \log_2 and \frac inside JSON would fail strict JSON.parse or turn \f into form-feed
  const rawWithSingleBackslashes =
    '```json\n{"score": 90, "masteryGap": "已写出 $I(a)-I(a|b)$", "strengths": ["计算正确：$I(a)=-\\log_2\\frac{1}{8}=3$ bit"], "weaknesses": ["建议写成 $-\\log_2\\left(\\frac{1}{8}\\right)$"], "idealAnswerSummary": "$I(a;b)=\\log_2\\frac{P(a|b)}{P(a)}$", "suggestedNextStep": "多练 $\\text{KL}$ 散度"}\n```';
  // Simulate an LLM omitting double escaping on \log_2 and \frac
  const sloppyRaw = rawWithSingleBackslashes.replace(/\\\\/g, '\\');
  const graded = parseAIGradeResponse(sloppyRaw);
  assert.equal(graded.score, 90);
  assert.equal(graded.passed, true);
  assert.ok(graded.strengths[0].includes('\\log_2'), `Expected \\log_2 in ${graded.strengths[0]}`);
  assert.ok(graded.strengths[0].includes('\\frac{1}{8}'), `Expected \\frac in ${graded.strengths[0]}`);
  assert.ok(graded.weaknesses[0].includes('\\right)'), `Expected \\right) in ${graded.weaknesses[0]}`);
  assert.ok(graded.suggestedNextStep.includes('\\text{KL}'), `Expected \\text in ${graded.suggestedNextStep}`);
});

test('per-unit AI chat history groups by chapter order, derives titles, and resolves latest unit session', () => {
  const t0 = 1_700_000_000_000;
  let sessions = updateSessionMessages(
    [],
    's-u03',
    {
      chapterId: 'ch04',
      chapterCode: 'U03',
      unitId: 'ch04-u1',
      unitTitle: 'Kraft不等式与前缀码',
    },
    () => [
      { id: 'm1', role: 'user', content: '为什么 Kraft 不等式是 $\\sum D^{-l_i} \\le 1$？', timestamp: t0 },
      { id: 'm2', role: 'assistant', content: '因为前缀码对应 D 叉树叶子节点。', timestamp: t0 + 100 },
    ],
    t0 + 100,
  );

  sessions = updateSessionMessages(
    sessions,
    's-u01-a',
    {
      chapterId: 'ch01',
      chapterCode: 'U01',
      unitId: 'ch01-u1',
      unitTitle: '信息的本质',
    },
    () => [{ id: 'm3', role: 'user', content: '自信息和信息熵的区别是什么？', timestamp: t0 + 200 }],
    t0 + 200,
  );

  sessions = updateSessionMessages(
    sessions,
    's-u01-b',
    {
      chapterId: 'ch01',
      chapterCode: 'U01',
      unitId: 'ch01-u1',
      unitTitle: '信息的本质',
    },
    () => [{ id: 'm4', role: 'user', content: '互信息什么时候可以为负？', timestamp: t0 + 500 }],
    t0 + 500,
  );

  // Latest session for ch01-u1 should be s-u01-b
  const latestU01 = getLatestSessionForUnit(sessions, 'ch01', 'ch01-u1');
  assert.equal(latestU01?.id, 's-u01-b');
  assert.equal(latestU01?.title, '互信息什么时候可以为负？');

  // Grouping follows curriculum chapter order (U01 before U03)
  const groups = groupSessionsByChapter(sessions, BUILT_IN_CHAPTERS);
  assert.deepEqual(
    groups.map((g) => g.chapterCode),
    ['U01', 'U03'],
  );
  assert.equal(groups[0].sessions.length, 2);
  assert.equal(groups[0].sessions[0].id, 's-u01-b');
  assert.equal(groups[1].sessions[0].id, 's-u03');

  // Delete one session and verify remaining state
  const afterDelete = deleteChatSession(sessions, 's-u01-b');
  assert.equal(getLatestSessionForUnit(afterDelete, 'ch01', 'ch01-u1')?.id, 's-u01-a');
  assert.equal(deriveSessionTitle('##   请解释 $$H(X|Y)$$ 含义\n详细一点'), '请解释 [公式] 含义 详细一点');
});

test('sanitizeSessionsForStorage clears streaming flags, drops empty drafts, and trims old image payloads', () => {
  const img = { id: 'i1', name: 'note.png', mimeType: 'image/png', dataUrl: 'data:image/png;base64,AAAA' };
  const sNew = createChatSession(
    { chapterId: 'ch02', chapterCode: 'U02', unitId: 'ch02-u1', unitTitle: '信息熵' },
    {
      id: 'new',
      now: 2000,
      messages: [
        { id: 'u1', role: 'user', content: '看图', images: [img], timestamp: 2000 },
        { id: 'a1', role: 'assistant', content: '正在生成', isStreaming: true, timestamp: 2001 },
      ],
    },
  );
  const sOld = createChatSession(
    { chapterId: 'ch01', chapterCode: 'U01', unitId: 'ch01-u1', unitTitle: '信息的本质' },
    {
      id: 'old',
      now: 1000,
      messages: [{ id: 'u2', role: 'user', content: '旧图', images: [img], timestamp: 1000 }],
    },
  );
  const sEmpty = createChatSession(
    { chapterId: 'ch04', chapterCode: 'U04', unitId: 'ch04-u1', unitTitle: '信道容量' },
    { id: 'empty', now: 3000, messages: [] },
  );

  const sanitized = sanitizeSessionsForStorage([sOld, sEmpty, sNew], {
    keepImagesInLatestSessions: 1,
  });

  assert.equal(sanitized.length, 2, 'Empty draft session should be dropped');
  assert.equal(sanitized[0].id, 'new');
  assert.equal(sanitized[0].messages[0].images?.length, 1, 'Newest session keeps images');
  assert.equal(sanitized[0].messages[1].isStreaming, undefined, 'Transient isStreaming flag removed');
  assert.equal(sanitized[1].id, 'old');
  assert.equal(sanitized[1].messages[0].images, undefined, 'Older session images stripped for quota safety');
});

test('workspace split-pane layout clamps AI sidebar width and auto-collapses left TOC when space gets tight', () => {
  assert.equal(clampAISidebarWidth(200, 1440), MIN_AI_SIDEBAR_WIDTH);
  assert.equal(clampAISidebarWidth(999, 1440), MAX_AI_SIDEBAR_WIDTH);
  // Preserves >= 420px for workspace on smaller desktop viewports
  assert.equal(clampAISidebarWidth(700, 900), 480);

  // Wide desktop (1440px) with default 400px AI sidebar -> 1040px left >= 1020 -> TOC stays docked
  const openDefault = computeWorkspaceLayoutMetrics({
    viewportWidth: 1440,
    aiSidebarOpen: true,
    aiSidebarWidth: DEFAULT_AI_SIDEBAR_WIDTH,
    tocUserCollapsed: false,
  });
  assert.equal(openDefault.isDesktopSplit, true);
  assert.equal(openDefault.effectiveAiWidth, 400);
  assert.equal(openDefault.availableWorkspaceWidth, 1040);
  assert.equal(openDefault.shouldAutoCollapseToc, false);
  assert.equal(openDefault.isTocDockedOpen, true);

  // Dragging AI sidebar wider to 540px -> 900px left < 1020 -> TOC auto-collapses cleanly
  const draggedWide = computeWorkspaceLayoutMetrics({
    viewportWidth: 1440,
    aiSidebarOpen: true,
    aiSidebarWidth: 540,
    tocUserCollapsed: false,
  });
  assert.equal(draggedWide.availableWorkspaceWidth, 900);
  assert.ok(draggedWide.availableWorkspaceWidth < AUTO_COLLAPSE_TOC_WIDTH);
  assert.equal(draggedWide.shouldAutoCollapseToc, true);
  assert.equal(draggedWide.isTocDockedOpen, false);
  assert.equal(draggedWide.isCompactHeader, true);

  // Manual TOC collapse stays respected even on wide screen with AI closed
  const manualClosed = computeWorkspaceLayoutMetrics({
    viewportWidth: 1440,
    aiSidebarOpen: false,
    aiSidebarWidth: 400,
    tocUserCollapsed: true,
  });
  assert.equal(manualClosed.shouldAutoCollapseToc, false);
  assert.equal(manualClosed.isTocDockedOpen, false);

  // Mobile viewport falls back to non-split overlay
  const mobile = computeWorkspaceLayoutMetrics({
    viewportWidth: 390,
    aiSidebarOpen: true,
    aiSidebarWidth: 400,
    tocUserCollapsed: false,
  });
  assert.equal(mobile.isDesktopSplit, false);
  assert.equal(mobile.shouldAutoCollapseToc, true);
  assert.equal(mobile.useCompactNavRow, true);
});

test('sine-wave aliasing and 1D Kalman filter math helpers obey Lect.09 and Lect.10 theorems', () => {
  // Lect.09: safe sampling fs > 2f
  const safe = computeSineAliasing(2.0, 5.0, Math.PI / 6);
  assert.equal(safe.status, 'safe');
  assert.equal(safe.aliasedFreq, 2.0);
  assert.equal(safe.phaseFlipped, false);

  // Lect.09: critical half-period fs = 2f
  const crit = computeSineAliasing(2.5, 5.0, Math.PI / 6);
  assert.equal(crit.status, 'critical');

  // Lect.09: aliased negative fold (f=8Hz, fs=10Hz -> f1=2Hz, phase1 = pi - phi)
  const phi = Math.PI / 6;
  const aliased = computeSineAliasing(8.0, 10.0, phi);
  assert.equal(aliased.status, 'aliased');
  assert.ok(Math.abs(aliased.aliasedFreq - 2.0) < 1e-6);
  assert.equal(aliased.phaseFlipped, true);
  assert.ok(Math.abs(aliased.aliasedPhase - (Math.PI - phi)) < 1e-6);
  // Sample points must match identically for all integer n
  for (let n = 0; n < 10; n++) {
    const t = n / 10.0;
    const orig = Math.sin(2 * Math.PI * 8.0 * t + phi);
    const fake = Math.sin(2 * Math.PI * aliased.aliasedFreq * t + aliased.aliasedPhase);
    assert.ok(Math.abs(orig - fake) < 1e-9, `Sample mismatch at n=${n}`);
  }

  // Lect.10: 1D Kalman steady-state algebraic Riccati P^2 + Q*P - Q*R = 0 and MSE reduction
  const q = 0.08;
  const r = 0.8;
  const sim = simulateKalman1D(q, r);
  const riccatiResidual = sim.steadyVariance ** 2 + q * sim.steadyVariance - q * r;
  assert.ok(Math.abs(riccatiResidual) < 1e-9, `Riccati residual too large: ${riccatiResidual}`);
  assert.ok(sim.kfMse < sim.rawMse, `Expected Kalman MSE (${sim.kfMse}) < raw MSE (${sim.rawMse})`);

  // Higher R (noisier sensor) lowers steady-state Kalman gain K
  const simHighR = simulateKalman1D(q, 2.4);
  assert.ok(simHighR.steadyGain < sim.steadyGain);
});

test('example-first studyFlow orders objective warm-ups first and every U09/U10 micro-unit has an inline objective drill', () => {
  const u09 = BUILT_IN_CHAPTERS.find((c) => c.code === 'U09')!;
  const u10 = BUILT_IN_CHAPTERS.find((c) => c.code === 'U10')!;

  // Every micro-unit across all 10 chapters has >= 1 inline exercise
  for (const ch of BUILT_IN_CHAPTERS) {
    for (const u of ch.units) {
      const ordered = orderUnitInlineExercises(ch.exercises, u.id);
      assert.ok(ordered.length >= 1, `Unit ${u.id} should have >= 1 inline exercise`);
    }
  }

  // Every micro-unit in U09 and U10 starts with a fast objective warm-up (choice or multi)
  for (const ch of [u09, u10]) {
    for (const u of ch.units) {
      const ordered = orderUnitInlineExercises(ch.exercises, u.id);
      assert.ok(
        ordered[0].type === 'choice' || ordered[0].type === 'multi',
        `Unit ${u.id} should lead inline drills with a fast objective warm-up, got ${ordered[0].type}`,
      );
    }
  }

  // Verify U10-u2 specifically leads with L1 choice (ch10-ex7) before L3 proof (ch10-ex4)
  const u10u2Drills = orderUnitInlineExercises(u10.exercises, 'ch10-u2');
  assert.deepEqual(
    u10u2Drills.map((ex) => ex.id),
    ['ch10-ex7', 'ch10-ex4'],
  );

  // Verify section heading extraction cleanly parses formalContent headings
  const titles = extractFormalSectionTitles(u10.units[1].formalContent);
  assert.equal(titles.length, 3);
  assert.ok(titles[0].includes('Gauss–Markov'));
});

test('chatScroll detaches auto-follow when user scrolls up and re-attaches only near bottom', () => {
  // Non-overflowing container stays pinned
  assert.equal(isNearBottom({ scrollTop: 0, clientHeight: 500, scrollHeight: 420 }), true);

  // Within default 48px threshold stays pinned
  assert.equal(isNearBottom({ scrollTop: 960, clientHeight: 500, scrollHeight: 1500 }), true);

  // Scrolled up more than 48px detaches auto-scroll
  assert.equal(isNearBottom({ scrollTop: 800, clientHeight: 500, scrollHeight: 1500 }), false);
  assert.equal(
    computeNextAutoScrollLock({
      metrics: { scrollTop: 800, clientHeight: 500, scrollHeight: 1500 },
    }),
    false,
  );

  // Upward wheel immediately detaches even if still within threshold
  assert.equal(shouldDetachAutoScrollOnWheel(-12), true);
  assert.equal(shouldDetachAutoScrollOnWheel(0), false);
  assert.equal(shouldDetachAutoScrollOnWheel(24), false);
  assert.equal(
    computeNextAutoScrollLock({
      metrics: { scrollTop: 1000, clientHeight: 500, scrollHeight: 1500 },
      userScrolledUp: true,
    }),
    false,
  );
});

test('all 10 chapters and all 25 micro-units have complete zero-to-one guided scaffolding and visual widgets', () => {
  for (const ch of BUILT_IN_CHAPTERS) {
    const chGuide = CHAPTER_GUIDES[ch.id];
    assert.ok(chGuide, `Chapter ${ch.code} (${ch.id}) missing CHAPTER_GUIDES entry`);
    assert.ok(chGuide.fromPrevious.length > 10);
    assert.ok(chGuide.chapterMission.length > 10);
    assert.ok(chGuide.videos.length >= 2, `Chapter ${ch.code} should have >= 2 curated video links`);
    for (const v of chGuide.videos) {
      assert.ok(v.url.startsWith('https://'), `Video URL must use https: ${v.url}`);
    }

    for (const u of ch.units) {
      const uGuide = getUnitGuide(u.id);
      assert.ok(uGuide, `Unit ${u.id} missing UNIT_GUIDES entry`);
      assert.ok(uGuide.coreFormulas.length >= 1, `Unit ${u.id} needs >= 1 coreFormula`);
      assert.ok(uGuide.symbolGlossary.length >= 2, `Unit ${u.id} needs >= 2 symbolGlossary items`);
      assert.ok(uGuide.warmupExample.steps.length >= 2, `Unit ${u.id} needs >= 2 warmup steps`);
      const validIds = new Set(uGuide.quickCheck.options.map((o) => o.id));
      assert.ok(
        validIds.has(uGuide.quickCheck.correctOptionId),
        `Unit ${u.id} quickCheck correctOptionId must match an option`,
      );
    }
  }

  // Verify the 4 new visual diagrams are mounted on the target abstract units
  const findUnit = (chCode: string, unitId: string) =>
    BUILT_IN_CHAPTERS.find((c) => c.code === chCode)!.units.find((u) => u.id === unitId)!;
  assert.equal(findUnit('U02', 'ch02-u1').widgetId, 'i-diagram');
  assert.equal(findUnit('U03', 'ch04-u2').widgetId, 'huffman-tree');
  assert.equal(findUnit('U08', 'ch08-u1').widgetId, 'fourier-synth');
  assert.equal(findUnit('U10', 'ch10-u1').widgetId, 'kalman-loop');
});

test('studyFlow jargon cleaner, legacy mode migration, Huffman walkthrough, and Kalman Gaussian fusion work accurately', () => {
  assert.equal(normalizeStudyFlowMode('example-first'), 'guided');
  assert.equal(normalizeStudyFlowMode('theory-first'), 'overview');
  assert.equal(normalizeStudyFlowMode('guided'), 'guided');
  assert.equal(normalizeStudyFlowMode('overview'), 'overview');

  const cleaned = cleanAcademicJargon('马尔可夫交集性质（Prop 2.12）与 Log-Sum 不等式（Thm 2.32）：$H(X)\\ge 0$');
  assert.equal(cleaned.includes('Prop 2.12'), false);
  assert.equal(cleaned.includes('Thm 2.32'), false);
  assert.ok(cleaned.includes('$H(X)\\ge 0$'), 'LaTeX math must be preserved untouched');

  // Huffman walkthrough produces optimal prefix-free codes meeting Kraft = 1 and H <= L < H + 1
  const huff = buildHuffmanWalkthrough([
    { label: 'A', prob: 0.4 },
    { label: 'B', prob: 0.3 },
    { label: 'C', prob: 0.2 },
    { label: 'D', prob: 0.1 },
  ]);
  assert.equal(huff.steps.length, 4); // initial + 3 merges
  assert.ok(Math.abs(huff.kraftSum - 1) < 1e-9);
  assert.ok(Math.abs(huff.expectedLength - 1.9) < 1e-9);
  assert.ok(huff.expectedLength >= huff.entropy && huff.expectedLength < huff.entropy + 1);

  // Kalman 1D Gaussian fusion always yields posterior variance strictly smaller than both prior and measurement
  const fused = computeGaussianFusion({ muPrior: 10, varPrior: 1, zMeas: 12, varMeas: 3 });
  assert.ok(Math.abs(fused.kalmanGain - 0.25) < 1e-9);
  assert.ok(Math.abs(fused.muPost - 10.5) < 1e-9);
  assert.ok(Math.abs(fused.varPost - 0.75) < 1e-9);
  assert.ok(fused.varPost < 1 && fused.varPost < 3);

  // U11 Quantum qubit Born probabilities & double-H interference vs mid-measurement
  const q0Coherent = computeQubitObservables({ thetaDeg: 0, phiDeg: 0, midMeasure: false });
  assert.ok(Math.abs(q0Coherent.p0Z - 1) < 1e-9);
  assert.ok(Math.abs(q0Coherent.doubleHP0 - 1) < 1e-9);

  const q0Measured = computeQubitObservables({ thetaDeg: 0, phiDeg: 0, midMeasure: true });
  assert.ok(Math.abs(q0Measured.doubleHP0 - 0.5) < 1e-9);

  const qPlus = computeQubitObservables({ thetaDeg: 90, phiDeg: 0, midMeasure: false });
  assert.ok(Math.abs(qPlus.p0Z - 0.5) < 1e-9);
  assert.ok(Math.abs(qPlus.pPlusX - 1) < 1e-9);

  const qMinus = computeQubitObservables({ thetaDeg: 90, phiDeg: 180, midMeasure: false });
  assert.ok(Math.abs(qMinus.p0Z - 0.5) < 1e-9);
  assert.ok(Math.abs(qMinus.pMinusX - 1) < 1e-9);
});
