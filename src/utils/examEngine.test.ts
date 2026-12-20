import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILT_IN_CHAPTERS } from '../data/chapters';
import {
  ALL_EXAM_PAPERS,
  CHAPTER_EXAM_PAPERS,
  COMPREHENSIVE_GRAND_PAPER,
} from '../data/exams';
import {
  buildPaperFormulaSheet,
  gradeExamPaper,
  gradeExamQuestion,
  parseNumericInput,
} from './examEngine';
import {
  buildExamQuestionAskAIPrompt,
  buildExerciseAskAIPrompt,
} from './aiPrompts';
import type { ExamUserAnswer } from '../types/exam';

test('deliverable count: exactly 22 chapter papers (A & B per chapter U01-U11) + 1 comprehensive grand paper = 23 papers', () => {
  assert.equal(ALL_EXAM_PAPERS.length, 23);
  assert.equal(CHAPTER_EXAM_PAPERS.length, 22);
  assert.equal(COMPREHENSIVE_GRAND_PAPER.kind, 'comprehensive');

  for (const ch of BUILT_IN_CHAPTERS) {
    const chPapers = CHAPTER_EXAM_PAPERS.filter((p) => p.chapterId === ch.id);
    assert.equal(chPapers.length, 2, `Expected 2 papers for ${ch.code} (${ch.id})`);
    assert.ok(
      chPapers.some((p) => p.kind === 'chapter-a'),
      `Missing A paper for ${ch.code}`
    );
    assert.ok(
      chPapers.some((p) => p.kind === 'chapter-b'),
      `Missing B paper for ${ch.code}`
    );
    assert.ok(
      COMPREHENSIVE_GRAND_PAPER.chapterIdsIncluded.includes(ch.id),
      `Comprehensive paper missing chapterId ${ch.id}`
    );
    assert.ok(
      COMPREHENSIVE_GRAND_PAPER.questions.some((q) => q.chapterId === ch.id),
      `Comprehensive paper has no question from ${ch.code} (${ch.id})`
    );
  }
});

test('all 23 papers and all 245 questions satisfy strict schema, 100-point total, and valid answer keys', () => {
  const seenPaperIds = new Set<string>();
  const seenQuestionIds = new Set<string>();
  const chapterMap = new Map(BUILT_IN_CHAPTERS.map((c) => [c.id, c]));

  for (const paper of ALL_EXAM_PAPERS) {
    assert.ok(!seenPaperIds.has(paper.id), `Duplicate paper id: ${paper.id}`);
    seenPaperIds.add(paper.id);

    const expectedCount = paper.kind === 'comprehensive' ? 25 : 10;
    assert.equal(
      paper.questions.length,
      expectedCount,
      `Paper ${paper.id} should have ${expectedCount} questions, got ${paper.questions.length}`
    );

    const totalPoints = paper.questions.reduce((sum, q) => sum + q.points, 0);
    assert.equal(totalPoints, 100, `Paper ${paper.id} should total 100 points, got ${totalPoints}`);

    for (const q of paper.questions) {
      assert.ok(!seenQuestionIds.has(q.id), `Duplicate question id: ${q.id}`);
      seenQuestionIds.add(q.id);

      const ch = chapterMap.get(q.chapterId);
      assert.ok(ch, `Unknown chapterId ${q.chapterId} in ${q.id}`);
      assert.equal(
        q.chapterCode,
        ch.code,
        `Mismatched chapterCode in ${q.id}: expected ${ch.code}, got ${q.chapterCode}`
      );
      assert.ok(q.prompt.trim().length > 5, `Empty prompt in ${q.id}`);
      assert.ok(q.formulaRef.trim().length > 2, `Empty formulaRef in ${q.id}`);
      assert.ok(q.displayAnswer.trim().length > 0, `Empty displayAnswer in ${q.id}`);
      assert.ok(q.solutionSteps.length >= 1, `Missing solutionSteps in ${q.id}`);

      if (q.type === 'numeric') {
        assert.equal(
          typeof q.acceptedNumber,
          'number',
          `Numeric question ${q.id} missing acceptedNumber`
        );
        assert.ok(
          Number.isFinite(q.acceptedNumber!),
          `Numeric question ${q.id} acceptedNumber is not finite`
        );
      } else {
        assert.ok(q.options && q.options.length >= 2, `Objective question ${q.id} needs >=2 options`);
        assert.ok(
          q.correctOptionIds && q.correctOptionIds.length >= 1,
          `Objective question ${q.id} missing correctOptionIds`
        );
        if (q.type === 'choice') {
          assert.equal(
            q.correctOptionIds.length,
            1,
            `Single-choice question ${q.id} must have exactly 1 correctOptionId`
          );
        }
        const optIds = new Set(q.options.map((o) => o.id));
        for (const cid of q.correctOptionIds) {
          assert.ok(optIds.has(cid), `Correct option ${cid} not in options of ${q.id}`);
        }
      }
    }
  }

  assert.equal(seenQuestionIds.size, 245);
});

test('anti-spoiler guardrail: zero digits allowed in any numeric placeholder and single-choice keys are balanced across A/B/C/D', () => {
  const singleChoiceCounts: Record<string, number> = { A: 0, B: 0, C: 0, D: 0 };
  let totalSingleChoice = 0;

  for (const paper of ALL_EXAM_PAPERS) {
    for (const q of paper.questions) {
      if (q.type === 'numeric' && q.placeholder) {
        assert.equal(
          /\d/.test(q.placeholder),
          false,
          `Spoiler leak! Numeric placeholder in ${q.id} contains a digit: "${q.placeholder}"`
        );
      }
      if (q.type === 'choice' && q.correctOptionIds?.length === 1) {
        const key = q.correctOptionIds[0];
        singleChoiceCounts[key] = (singleChoiceCounts[key] ?? 0) + 1;
        totalSingleChoice += 1;
      }
    }
  }

  assert.ok(totalSingleChoice >= 20, `Expected >=20 single-choice questions, got ${totalSingleChoice}`);
  for (const letter of ['A', 'B', 'C', 'D']) {
    const count = singleChoiceCounts[letter] ?? 0;
    assert.ok(count >= 4, `Choice letter ${letter} underrepresented: only ${count}/${totalSingleChoice}`);
    assert.ok(
      count / totalSingleChoice <= 0.45,
      `Choice letter ${letter} biased: ${count}/${totalSingleChoice}`
    );
  }
});

test('parseNumericInput parses integers, decimals, negatives, fractions, percentages, and rejects invalid inputs', () => {
  assert.equal(parseNumericInput('4'), 4);
  assert.equal(parseNumericInput('1.5'), 1.5);
  assert.equal(parseNumericInput('-1'), -1);
  assert.equal(parseNumericInput(' 3 / 2 '), 1.5);
  assert.equal(parseNumericInput('-1/2'), -0.5);
  assert.equal(parseNumericInput('25%'), 0.25);
  assert.equal(parseNumericInput('－0.5'), -0.5);
  assert.equal(parseNumericInput('3／4'), 0.75);
  assert.equal(parseNumericInput('75％'), 0.75);

  assert.equal(parseNumericInput(''), null);
  assert.equal(parseNumericInput('   '), null);
  assert.equal(parseNumericInput('abc'), null);
  assert.equal(parseNumericInput('1/0'), null);
  assert.equal(parseNumericInput('1+2'), null);
});

test('gradeExamQuestion and gradeExamPaper accurately grade numeric, fraction, single-choice, and multi-choice items', () => {
  const qFraction = COMPREHENSIVE_GRAND_PAPER.questions.find((q) => q.id === 'grand-q03')!;
  const gFraction = gradeExamQuestion(qFraction, { numericInput: '7/4' });
  assert.equal(gFraction.correct, true);
  assert.equal(gFraction.score, qFraction.points);

  const gWrong = gradeExamQuestion(qFraction, { numericInput: '2.0' });
  assert.equal(gWrong.correct, false);
  assert.equal(gWrong.score, 0);

  const gInvalid = gradeExamQuestion(qFraction, { numericInput: 'not-a-number' });
  assert.equal(gInvalid.answered, true);
  assert.equal(gInvalid.correct, false);

  const gBlank = gradeExamQuestion(qFraction, { numericInput: '' });
  assert.equal(gBlank.answered, false);
  assert.equal(gBlank.correct, false);

  // Perfect full-paper run on comprehensive grand paper
  const perfectAnswers: Record<string, ExamUserAnswer> = {};
  for (const q of COMPREHENSIVE_GRAND_PAPER.questions) {
    if (q.type === 'numeric') {
      perfectAnswers[q.id] = { numericInput: String(q.acceptedNumber) };
    } else {
      perfectAnswers[q.id] = { selectedOptionIds: [...(q.correctOptionIds ?? [])].reverse() };
    }
  }
  const grandGrade = gradeExamPaper(COMPREHENSIVE_GRAND_PAPER, perfectAnswers);
  assert.equal(grandGrade.totalScore, 100);
  assert.equal(grandGrade.maxScore, 100);
  assert.equal(grandGrade.pct, 100);
  assert.equal(grandGrade.correctCount, COMPREHENSIVE_GRAND_PAPER.questions.length);
});

test('buildPaperFormulaSheet builds non-empty formula groups for every paper and all 11 chapters for the grand paper', () => {
  for (const paper of ALL_EXAM_PAPERS) {
    const groups = buildPaperFormulaSheet(paper, BUILT_IN_CHAPTERS);
    assert.equal(
      groups.length,
      paper.chapterIdsIncluded.length,
      `Formula sheet group count mismatch for ${paper.id}`
    );
    for (const g of groups) {
      assert.ok(
        g.formulas.length >= 2,
        `Expected >= 2 formulas in formula sheet for ${paper.id} -> ${g.chapterCode}`
      );
    }
  }

  const grandGroups = buildPaperFormulaSheet(COMPREHENSIVE_GRAND_PAPER, BUILT_IN_CHAPTERS);
  assert.equal(grandGroups.length, 11);
});

test('AI prompt builders always include all choice options for objective exercises and exam questions', () => {
  const u11 = BUILT_IN_CHAPTERS.find((c) => c.code === 'U11')!;
  const choiceEx = u11.exercises.find((e) => e.type === 'choice')!;
  const proofEx = u11.exercises.find((e) => e.type === 'proof')!;

  const choicePrompt = buildExerciseAskAIPrompt(choiceEx, ['A'], true);
  assert.ok(choicePrompt.includes('选项：'), 'Exercise choice prompt must include options header');
  for (const opt of choiceEx.options ?? []) {
    assert.ok(
      choicePrompt.includes(`${opt.id}. ${opt.text}`),
      `Exercise prompt missing option ${opt.id}`,
    );
  }
  assert.ok(choicePrompt.includes('我刚才提交的选择：A'));

  const proofPrompt = buildExerciseAskAIPrompt(proofEx);
  assert.equal(proofPrompt.includes('选项：'), false, 'Non-objective exercise should not include options block');

  const u11PaperA = ALL_EXAM_PAPERS.find((p) => p.id === 'exam-u11-a')!;
  const examChoiceQ = u11PaperA.questions.find((q) => q.type === 'choice')!;
  const examNumericQ = u11PaperA.questions.find((q) => q.type === 'numeric')!;

  const examChoicePrompt = buildExamQuestionAskAIPrompt({
    paperTitle: u11PaperA.title,
    questionIndex: 4,
    question: examChoiceQ,
    userAnswer: { selectedOptionIds: ['A'] },
  });
  assert.ok(examChoicePrompt.includes('选项：'), 'Exam choice prompt must include options header');
  for (const opt of examChoiceQ.options ?? []) {
    assert.ok(
      examChoicePrompt.includes(`${opt.id}. ${opt.text}`),
      `Exam prompt missing option ${opt.id}`,
    );
  }
  assert.ok(examChoicePrompt.includes('我的作答：A'));

  const examNumericPrompt = buildExamQuestionAskAIPrompt({
    paperTitle: u11PaperA.title,
    questionIndex: 1,
    question: examNumericQ,
    userAnswer: { numericInput: '0.76' },
  });
  assert.equal(examNumericPrompt.includes('选项：'), false, 'Numeric exam question should not include options block');
});
