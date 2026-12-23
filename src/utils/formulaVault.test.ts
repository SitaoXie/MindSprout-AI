import test from 'node:test';
import assert from 'node:assert/strict';
import { BUILT_IN_CHAPTERS } from '../data/chapters';
import { FORMULA_CHAINS, FORMULA_QUICK_CONSTANTS } from '../data/formulaChains';
import {
  buildMasterFormulaCatalog,
  computeFormulaStats,
  filterFormulaCatalog,
  formulaFingerprint,
  normalizeFormulaMarkdown,
  shuffleItems,
  updateFormulaMastery,
} from './formulaVault';
import { buildFormulaAskAIPrompt, buildFormulaChainAskAIPrompt } from './aiPrompts';

test('normalizeFormulaMarkdown wraps bare LaTeX in display math and preserves mixed/prose strings', () => {
  assert.equal(
    normalizeFormulaMarkdown('E = h\\nu = \\frac{hc}{\\lambda}'),
    '$$E = h\\nu = \\frac{hc}{\\lambda}$$',
  );
  assert.equal(
    normalizeFormulaMarkdown('$$H(X) = -\\sum p(x)\\log_2 p(x)$$'),
    '$$H(X) = -\\sum p(x)\\log_2 p(x)$$',
  );
  assert.equal(
    normalizeFormulaMarkdown('概率大码短 + 最长码成对 + 最小两概率为最深兄弟'),
    '概率大码短 + 最长码成对 + 最小两概率为最深兄弟',
  );
  assert.equal(
    normalizeFormulaMarkdown('由 $Z_j$ 估 $x_k$：$k>j$ 预测'),
    '由 $Z_j$ 估 $x_k$：$k>j$ 预测',
  );
});

test('buildMasterFormulaCatalog collects all U01-U11 formulas with zero empty expressions and proper deduplication', () => {
  const catalog = buildMasterFormulaCatalog(BUILT_IN_CHAPTERS);
  assert.ok(catalog.length >= 90, `expected >= 90 distinct formulas across U01-U11, got ${catalog.length}`);

  const chapterCodes = new Set(catalog.map((item) => item.chapterCode));
  for (const ch of BUILT_IN_CHAPTERS) {
    assert.ok(chapterCodes.has(ch.code), `missing chapter ${ch.code} in master formula catalog`);
  }

  // Ensure every catalog item has non-empty title, formula, plainRead, and no raw un-wrapped LaTeX commands
  for (const item of catalog) {
    assert.ok(item.title.trim().length > 0, `empty title on ${item.id}`);
    assert.ok(item.formula.trim().length > 0, `empty formula on ${item.id}`);
    assert.ok(item.plainRead.trim().length > 0, `empty plainRead on ${item.id}`);
    if (item.formula.includes('\\frac') || item.formula.includes('\\sum') || item.formula.includes('\\rangle')) {
      assert.ok(
        item.formula.includes('$'),
        `raw LaTeX without $ delimiter found on ${item.id}: ${item.formula}`,
      );
    }
  }

  // Verify fingerprints within each unit are unique
  const byUnit = new Map<string, Set<string>>();
  for (const item of catalog) {
    const fp = formulaFingerprint(item.formula);
    const set = byUnit.get(item.unitId) ?? new Set<string>();
    assert.ok(!set.has(fp), `duplicate formula fingerprint in ${item.unitId}: ${item.title}`);
    set.add(fp);
    byUnit.set(item.unitId, set);
  }
});

test('FORMULA_CHAINS covers all 11 built-in chapters with valid unit references and derivation bridges', () => {
  assert.equal(FORMULA_CHAINS.length, 6);
  assert.ok(FORMULA_QUICK_CONSTANTS.length >= 8);

  const validUnitIds = new Set(
    BUILT_IN_CHAPTERS.flatMap((ch) => ch.units.map((u) => u.id)),
  );
  const coveredChapters = new Set<string>();

  for (const chain of FORMULA_CHAINS) {
    assert.ok(chain.steps.length >= 6, `chain ${chain.id} should have >= 6 steps`);
    chain.chaptersCovered.forEach((c) => coveredChapters.add(c));

    chain.steps.forEach((step, idx) => {
      assert.ok(validUnitIds.has(step.unitId), `invalid unitId ${step.unitId} in ${chain.id}`);
      assert.ok(step.formula.includes('$$'), `chain step ${step.id} should contain display math`);
      assert.ok(step.memoryHook.trim().length > 0, `missing memoryHook on ${step.id}`);
      if (idx < chain.steps.length - 1) {
        assert.ok(
          Boolean(step.bridgeToNext && step.bridgeToNext.trim().length > 0),
          `non-final step ${step.id} must have bridgeToNext`,
        );
      }
    });
  }

  for (const ch of BUILT_IN_CHAPTERS) {
    assert.ok(coveredChapters.has(ch.code), `FORMULA_CHAINS missing chapter coverage for ${ch.code}`);
  }
});

test('filterFormulaCatalog, mastery updates, stats computation, and shuffle work deterministically', () => {
  const catalog = buildMasterFormulaCatalog(BUILT_IN_CHAPTERS);
  let mastery = {};

  const first = catalog[0];
  const second = catalog[1];
  mastery = updateFormulaMastery(mastery, first.id, 'mastered', 1000);
  mastery = updateFormulaMastery(mastery, second.id, 'shaky', 2000);

  const stats = computeFormulaStats(catalog, mastery);
  assert.equal(stats.total, catalog.length);
  assert.equal(stats.mastered, 1);
  assert.equal(stats.shaky, 1);
  assert.equal(stats.unseen, catalog.length - 2);

  const u11Only = filterFormulaCatalog(catalog, { chapterCode: 'U11' }, mastery);
  assert.ok(u11Only.length >= 8);
  assert.ok(u11Only.every((item) => item.chapterCode === 'U11'));

  const groverHits = filterFormulaCatalog(catalog, { query: 'Grover' }, mastery);
  assert.ok(groverHits.length >= 1);

  const masteredOnly = filterFormulaCatalog(catalog, { masteryFilter: 'mastered' }, mastery);
  assert.equal(masteredOnly.length, 1);
  assert.equal(masteredOnly[0].id, first.id);

  const shuffled = shuffleItems([1, 2, 3, 4, 5], () => 0.1);
  assert.equal(shuffled.length, 5);
  assert.deepEqual([...shuffled].sort((a, b) => a - b), [1, 2, 3, 4, 5]);
});

test('AI formula prompt builders include formula, intuition, and chain context', () => {
  const single = buildFormulaAskAIPrompt({
    chapterCode: 'U06',
    title: 'Cramér-Rao 下界',
    formula: '$$\\text{Var}(\\hat\\theta) \\ge \\frac{1}{nI_1(\\theta)}$$',
    plainRead: '无偏估计的方差地板',
    bridgeToNext: '进而引出自然梯度',
  });
  assert.ok(single.includes('U06'));
  assert.ok(single.includes('Cramér-Rao'));
  assert.ok(single.includes('\\text{Var}'));
  assert.ok(single.includes('进而引出自然梯度'));

  const chainPrompt = buildFormulaChainAskAIPrompt({
    chainTitle: '香农熵、散度与无损压缩母链',
    chaptersCovered: ['U01', 'U02', 'U03'],
    stepTitles: ['自信息量', '信息熵', 'KL 散度'],
  });
  assert.ok(chainPrompt.includes('U01 → U02 → U03'));
  assert.ok(chainPrompt.includes('1. 自信息量'));
  assert.ok(chainPrompt.includes('3. KL 散度'));
});
