import type { Chapter } from '../types/learning';
import type {
  FormulaCatalogItem,
  FormulaMasteryLevel,
  FormulaMasteryMap,
  FormulaStats,
} from '../types/formula';
import { getUnitGuide } from '../data/unitGuides';
import { FORMULA_CHAINS } from '../data/formulaChains';

const FORMULA_MASTERY_STORAGE_KEY = 'sjtu_info_formula_mastery_v1';

/**
 * Ensures pure raw LaTeX expressions (without `$` delimiters, such as U11 memoryCards)
 * are cleanly wrapped in display math `$$...$$` for KaTeX rendering, while preserving
 * already-delimited math and pure Chinese prose cards.
 */
export function normalizeFormulaMarkdown(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.includes('$')) return trimmed;

  const looksLikeRawLatex =
    /[\\^_]/.test(trimmed) || (/[=<>≤≥]/.test(trimmed) && /[A-Za-z]/.test(trimmed));

  if (looksLikeRawLatex) {
    return `$$${trimmed}$$`;
  }
  return trimmed;
}

/**
 * Computes a forgiving canonical fingerprint for deduplicating identical formulas
 * across UNIT_GUIDES.coreFormulas and KnowledgeUnit.memoryCards within a unit.
 */
export function formulaFingerprint(raw: string): string {
  return raw
    .replace(/\$/g, '')
    .replace(/\\(?:left|right|bigl|bigr|Bigl|Bigr|quad|qquad|!|,|;|:|\s)/g, '')
    .replace(/\\epsilon\b/g, '\\varepsilon')
    .replace(/\\top\b/g, 'T')
    .replace(/\{([A-Za-z0-9])\}/g, '$1')
    .replace(/\s+/g, '')
    .toLowerCase();
}

/**
 * Collects ALL formulas across every chapter (built-in U01–U11 plus any custom chapters)
 * by merging UNIT_GUIDES.coreFormulas and unit.memoryCards with smart same-unit deduplication.
 */
export function buildMasterFormulaCatalog(chapters: Chapter[]): FormulaCatalogItem[] {
  const sortedChapters = [...chapters].sort((a, b) => a.order - b.order);
  const unitToChains = new Map<string, string[]>();

  for (const chain of FORMULA_CHAINS) {
    for (const step of chain.steps) {
      const existing = unitToChains.get(step.unitId) ?? [];
      if (!existing.includes(chain.id)) {
        existing.push(chain.id);
        unitToChains.set(step.unitId, existing);
      }
    }
  }

  const catalog: FormulaCatalogItem[] = [];

  for (const ch of sortedChapters) {
    for (const unit of ch.units) {
      const guide = getUnitGuide(unit.id);
      const unitChainIds = unitToChains.get(unit.id) ?? [];
      const unitItems: FormulaCatalogItem[] = [];
      const fingerprintToIdx = new Map<string, number>();

      // 1. Add canonical core formulas from unitGuides first (carry plain-language oneLineRead)
      if (guide?.coreFormulas) {
        guide.coreFormulas.forEach((cf, idx) => {
          const normalized = normalizeFormulaMarkdown(cf.formula);
          const fp = formulaFingerprint(normalized);
          if (!fp || fingerprintToIdx.has(fp)) return;

          fingerprintToIdx.set(fp, unitItems.length);
          unitItems.push({
            id: `${unit.id}::g${idx}`,
            chapterId: ch.id,
            chapterCode: ch.code,
            chapterTitle: ch.title,
            chapterOrder: ch.order,
            unitId: unit.id,
            unitTitle: unit.title,
            title: cf.title,
            formula: normalized,
            plainRead: cf.oneLineRead,
            condition: unit.boundaryTraps[0],
            source: 'guide',
            chainIds: unitChainIds,
          });
        });
      }

      // 2. Merge all memoryCards from the chapter definition so zero closed-book formulas are missed
      if (unit.memoryCards) {
        unit.memoryCards.forEach((mc, idx) => {
          const normalized = normalizeFormulaMarkdown(mc.formula);
          const fp = formulaFingerprint(normalized);
          if (!fp) return;

          const existingIdx = fingerprintToIdx.get(fp);
          if (existingIdx !== undefined) {
            const existing = unitItems[existingIdx];
            if (mc.condition && (!existing.condition || mc.condition.length > 0)) {
              existing.condition = mc.condition;
            }
            existing.source = 'merged';
            return;
          }

          fingerprintToIdx.set(fp, unitItems.length);
          unitItems.push({
            id: `${unit.id}::m${idx}`,
            chapterId: ch.id,
            chapterCode: ch.code,
            chapterTitle: ch.title,
            chapterOrder: ch.order,
            unitId: unit.id,
            unitTitle: unit.title,
            title: mc.name,
            formula: normalized,
            plainRead: mc.condition ?? unit.oneLiner,
            condition: mc.condition,
            source: 'memory',
            chainIds: unitChainIds,
          });
        });
      }

      catalog.push(...unitItems);
    }
  }

  return catalog;
}

export function getMasteryLevel(
  masteryMap: FormulaMasteryMap,
  formulaId: string,
): FormulaMasteryLevel {
  return masteryMap[formulaId]?.level ?? 'unseen';
}

export function updateFormulaMastery(
  masteryMap: FormulaMasteryMap,
  formulaId: string,
  level: FormulaMasteryLevel,
  now = Date.now(),
): FormulaMasteryMap {
  const prev = masteryMap[formulaId];
  return {
    ...masteryMap,
    [formulaId]: {
      level,
      updatedAt: now,
      reviewCount: (prev?.reviewCount ?? 0) + 1,
    },
  };
}

export function filterFormulaCatalog(
  items: FormulaCatalogItem[],
  options: {
    chapterCode?: string;
    masteryFilter?: 'all' | FormulaMasteryLevel;
    query?: string;
    chainId?: string;
  },
  masteryMap: FormulaMasteryMap = {},
): FormulaCatalogItem[] {
  const q = (options.query ?? '').trim().toLowerCase();

  return items.filter((item) => {
    if (options.chapterCode && options.chapterCode !== 'ALL' && item.chapterCode !== options.chapterCode) {
      return false;
    }
    if (options.chainId && options.chainId !== 'ALL' && !item.chainIds.includes(options.chainId)) {
      return false;
    }
    if (options.masteryFilter && options.masteryFilter !== 'all') {
      const level = getMasteryLevel(masteryMap, item.id);
      if (level !== options.masteryFilter) return false;
    }
    if (q) {
      const haystack = [
        item.chapterCode,
        item.chapterTitle,
        item.unitTitle,
        item.title,
        item.formula,
        item.plainRead,
        item.condition ?? '',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

export function computeFormulaStats(
  items: FormulaCatalogItem[],
  masteryMap: FormulaMasteryMap,
): FormulaStats {
  let mastered = 0;
  let shaky = 0;
  let unseen = 0;
  const byChapter: Record<string, { total: number; mastered: number; shaky: number }> = {};

  for (const item of items) {
    const level = getMasteryLevel(masteryMap, item.id);
    if (!byChapter[item.chapterCode]) {
      byChapter[item.chapterCode] = { total: 0, mastered: 0, shaky: 0 };
    }
    byChapter[item.chapterCode].total += 1;

    if (level === 'mastered') {
      mastered += 1;
      byChapter[item.chapterCode].mastered += 1;
    } else if (level === 'shaky') {
      shaky += 1;
      byChapter[item.chapterCode].shaky += 1;
    } else {
      unseen += 1;
    }
  }

  const total = items.length;
  const masteredPct = total > 0 ? Math.round((mastered / total) * 100) : 0;

  return {
    total,
    mastered,
    shaky,
    unseen,
    masteredPct,
    byChapter,
  };
}

/**
 * Deterministic Fisher-Yates shuffle helper (supports optional seed for testing).
 */
export function shuffleItems<T>(items: T[], randomFn: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(randomFn() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function loadFormulaMastery(): FormulaMasteryMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(FORMULA_MASTERY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as FormulaMasteryMap;
  } catch {
    return {};
  }
}

export function saveFormulaMastery(map: FormulaMasteryMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FORMULA_MASTERY_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota errors in restricted sandboxes
  }
}
