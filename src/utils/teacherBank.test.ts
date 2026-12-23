import test from 'node:test';
import assert from 'node:assert/strict';
import katex from 'katex';
import type { TeacherBankProgressMap } from '../types/teacherBank';
import {
  computeTeacherBankStats,
  filterTeacherQuestions,
  getQuestionStatus,
  pickTeacherQuestionCandidate,
  TEACHER_CATEGORY_META,
  TEACHER_CHAPTER_META,
  TEACHER_QUESTION_BY_NUMBER,
  TEACHER_QUESTIONS,
  updateTeacherQuestionProgress,
} from './teacherBank';

function extractMathSegments(text: string): { display: boolean; expr: string; unbalanced: boolean }[] {
  const segments: { display: boolean; expr: string; unbalanced: boolean }[] = [];
  let i = 0;
  const n = text.length;
  while (i < n) {
    if (text[i] === '\\' && text[i + 1] === '$') {
      i += 2;
      continue;
    }
    if (text[i] === '$' && text[i + 1] === '$') {
      const end = text.indexOf('$$', i + 2);
      if (end === -1) {
        segments.push({ display: true, expr: text.slice(i + 2), unbalanced: true });
        break;
      }
      segments.push({ display: true, expr: text.slice(i + 2, end), unbalanced: false });
      i = end + 2;
      continue;
    }
    if (text[i] === '$') {
      let j = i + 1;
      let found = -1;
      while (j < n) {
        if (text[j] === '\\' && text[j + 1] === '$') {
          j += 2;
          continue;
        }
        if (text[j] === '$') {
          found = j;
          break;
        }
        j += 1;
      }
      if (found === -1) {
        segments.push({ display: false, expr: text.slice(i + 1), unbalanced: true });
        break;
      }
      segments.push({ display: false, expr: text.slice(i + 1, found), unbalanced: false });
      i = found + 1;
      continue;
    }
    i += 1;
  }
  return segments;
}

test('teacher bank contains all 1,044 contiguous proofread questions with valid metadata', () => {
  assert.equal(TEACHER_QUESTIONS.length, 1044);
  const seenIds = new Set<string>();
  for (let idx = 0; idx < TEACHER_QUESTIONS.length; idx += 1) {
    const q = TEACHER_QUESTIONS[idx];
    assert.equal(q.number, idx + 1);
    assert.equal(seenIds.has(q.id), false);
    seenIds.add(q.id);
    assert.ok(q.prompt.trim().length > 0, `Q${q.number} prompt should not be empty`);
    assert.ok(q.answer.trim().length > 0, `Q${q.number} answer should not be empty`);
    assert.ok(q.chapterCode in TEACHER_CHAPTER_META, `Q${q.number} invalid chapter ${q.chapterCode}`);
    assert.ok(q.category in TEACHER_CATEGORY_META, `Q${q.number} invalid category ${q.category}`);
  }
  assert.equal(TEACHER_QUESTION_BY_NUMBER.get(534)?.number, 534);
  assert.equal(TEACHER_QUESTION_BY_NUMBER.get(547)?.number, 547);
});

test('all 1,044 proofread questions and answers pass strict KaTeX parsing with zero PDF residue', () => {
  const katexErrors: string[] = [];
  const pdfResidueErrors: string[] = [];

  for (const q of TEACHER_QUESTIONS) {
    for (const [field, text] of [
      ['prompt', q.prompt],
      ['answer', q.answer],
    ] as const) {
      const segments = extractMathSegments(text);
      for (const seg of segments) {
        if (seg.unbalanced) {
          katexErrors.push(`Q${q.number}.${field}: unbalanced $ near "${seg.expr.slice(0, 40)}"`);
          continue;
        }
        try {
          katex.renderToString(seg.expr, {
            displayMode: seg.display,
            throwOnError: true,
            strict: false,
          });
        } catch (err) {
          katexErrors.push(
            `Q${q.number}.${field}: ${err instanceof Error ? err.message : String(err)} [expr=${seg.expr.slice(0, 50)}]`,
          );
        }
      }

      // Check prose outside math for known PDF extraction corruption artifacts
      const proseOnly = text
        .replace(/\$\$[\s\S]*?\$\$/g, ' ')
        .replace(/(?<!\\)\$[^$]*?\$/g, ' ');
      if (/[\u0338ˆ¯˜]/.test(proseOnly) || /\b(?:eY|bQ|bU|bP)\b/.test(proseOnly) || /\?[A-Z]/.test(proseOnly)) {
        pdfResidueErrors.push(`Q${q.number}.${field}: residual PDF glyph/token`);
      }
    }
  }

  assert.deepEqual(katexErrors, []);
  assert.deepEqual(pdfResidueErrors, []);
});

test('teacher bank filtering, progress updates, stats, and candidate picking work deterministically', () => {
  let progress: TeacherBankProgressMap = {};
  const q534 = TEACHER_QUESTION_BY_NUMBER.get(534)!;
  const q547 = TEACHER_QUESTION_BY_NUMBER.get(547)!;

  progress = updateTeacherQuestionProgress(progress, q534.id, {
    status: 'mastered',
    bookmarked: true,
    draft: 'Kalman gain $K_k = P_{k|k-1} H^T S_k^{-1}$',
  });
  progress = updateTeacherQuestionProgress(progress, q547.id, {
    status: 'review',
  });

  assert.equal(getQuestionStatus(progress, q534.id), 'mastered');
  assert.equal(getQuestionStatus(progress, q547.id), 'review');

  const byExactNum = filterTeacherQuestions(TEACHER_QUESTIONS, progress, { query: 'Q534' });
  assert.equal(byExactNum.length, 1);
  assert.equal(byExactNum[0].number, 534);

  const masteredOnly = filterTeacherQuestions(TEACHER_QUESTIONS, progress, { status: 'mastered' });
  assert.deepEqual(
    masteredOnly.map((q) => q.number),
    [534],
  );

  const bookmarkedOnly = filterTeacherQuestions(TEACHER_QUESTIONS, progress, { status: 'bookmarked' });
  assert.deepEqual(
    bookmarkedOnly.map((q) => q.number),
    [534],
  );

  const kalmanCalc = filterTeacherQuestions(TEACHER_QUESTIONS, progress, {
    chapterCode: 'U10',
    category: 'calculation',
    query: 'Kalman',
  });
  assert.ok(kalmanCalc.length > 0);
  assert.ok(kalmanCalc.every((q) => q.chapterCode === 'U10' && q.category === 'calculation'));

  const stats = computeTeacherBankStats(TEACHER_QUESTIONS, progress);
  assert.equal(stats.total, 1044);
  assert.equal(stats.mastered, 1);
  assert.equal(stats.review, 1);
  assert.equal(stats.bookmarked, 1);
  assert.equal(stats.unseen, 1042);

  // Review items are prioritized over unseen items when picking candidates
  const reviewPick = pickTeacherQuestionCandidate(TEACHER_QUESTIONS, progress, {
    onlyUnmastered: true,
    seed: 0,
  });
  assert.equal(reviewPick?.number, 547);

  // Excluding 547 and mastered 534 picks another unmastered question cleanly
  const nextPick = pickTeacherQuestionCandidate(TEACHER_QUESTIONS, progress, {
    onlyUnmastered: true,
    excludeNumbers: [547],
    seed: 0,
  });
  assert.ok(nextPick);
  assert.notEqual(nextPick.number, 534);
  assert.notEqual(nextPick.number, 547);
});
