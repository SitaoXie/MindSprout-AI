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
  buildGeminiModelsUrl,
  buildGeminiRequestBody,
  buildGeminiStreamUrl,
  buildOllamaTagsUrl,
  buildOpenAIChatUrl,
  buildOpenAIModelsUrl,
  buildOpenAIRequestBody,
  DEFAULT_AI_CONFIG,
  parseAIGradeResponse,
  parseModelsResponse,
  parseThinkingContent,
} from './aiClient.ts';
import { getCustomChapterTemplate, validateCustomChapter } from './curriculumLoader.ts';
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
  const ok = validateCustomChapter(tpl, 8);
  assert.equal(ok.valid, true);
  assert.equal(ok.chapter?.id, 'ch09-sampling-kalman');
  assert.equal(ok.chapter?.units.length, 1);

  const bad = validateCustomChapter({ title: '', units: [] }, 8);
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
