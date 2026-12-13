import type { Exercise } from '../types/learning';

export type StudyFlowMode = 'guided' | 'overview';
export type GuidedStep = 1 | 2 | 3 | 4;

export const STUDY_FLOW_STORAGE_KEY = 'infosci_study_flow_mode_v2';
const LEGACY_STUDY_FLOW_STORAGE_KEY = 'infosci_study_flow_mode_v1';
export const GUIDED_PROGRESS_STORAGE_KEY = 'infosci_guided_step_progress_v1';

export interface GuidedStepMeta {
  step: GuidedStep;
  shortTitle: string;
  fullTitle: string;
  hint: string;
}

export const GUIDED_STEPS: GuidedStepMeta[] = [
  {
    step: 1,
    shortTitle: '先懂直觉',
    fullTitle: '第 1 步 · 零公式看懂场景与图解',
    hint: '先搞明白“为什么要学这个”，不急着背符号',
  },
  {
    step: 2,
    shortTitle: '认清公式',
    fullTitle: '第 2 步 · 本节必认公式与符号白话翻译',
    hint: '逐个字母翻译成人话，彻底看懂再算题',
  },
  {
    step: 3,
    shortTitle: '手算热身',
    fullTitle: '第 3 步 · 30 秒数字热身与秒懂小测',
    hint: '用最简数字手算一遍，1 道小题确认真懂',
  },
  {
    step: 4,
    shortTitle: '母题刷题',
    fullTitle: '第 4 步 · 闭卷母题、随堂刷题与完整推导',
    hint: '基础打牢后再攻考试题型，长证明放底按需看',
  },
];

const EXERCISE_TYPE_ORDER: Record<Exercise['type'], number> = {
  choice: 0,
  multi: 1,
  calculation: 2,
  proof: 3,
};

const EXERCISE_TYPE_SHORT_LABELS: Record<Exercise['type'], string> = {
  choice: '单选速测',
  multi: '多选辨析',
  calculation: '动手计算',
  proof: '闭卷推导',
};

export function getExerciseTypeShortLabel(type: Exercise['type']): string {
  return EXERCISE_TYPE_SHORT_LABELS[type];
}

export function normalizeStudyFlowMode(raw: string | null | undefined): StudyFlowMode {
  if (raw === 'overview' || raw === 'theory-first') return 'overview';
  return 'guided';
}

/**
 * Soften intimidating lecture numbering / proposition jargon (e.g., Prop 2.12, Thm 7.15, Lect.09)
 * in headings and body copy so learners focus on concepts rather than slide codes,
 * while preserving LaTeX math expressions untouched.
 */
export function cleanAcademicJargon(text: string): string {
  return text
    .replace(/（(?:Lect\.\d+[^）]*|Prop\s*\d+(?:\.\d+)?[^）]*|Thm\s*\d+(?:\.\d+)?[^）]*|Lemma\s*\d+(?:\.\d+)?[^）]*)）/gi, '')
    .replace(/\((?:Lect\.\d+[^)]*|Prop\s*\d+(?:\.\d+)?[^)]*|Thm\s*\d+(?:\.\d+)?[^)]*|Lemma\s*\d+(?:\.\d+)?[^)]*)\)/gi, '')
    .replace(/\b(?:Prop|Proposition|Thm|Theorem|Lemma)\s*\d+(?:\.\d+)?[：:\s]*/gi, '')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Filter exercises belonging to a micro-unit and order them from fast,
 * low-friction objective warm-ups (`choice` / `multi`) to hands-on
 * `calculation` and deeper `proof` problems, breaking ties by difficulty.
 */
export function orderUnitInlineExercises(exercises: Exercise[], unitId: string): Exercise[] {
  return exercises
    .filter((ex) => ex.unitId === unitId)
    .sort((a, b) => {
      const typeDiff = EXERCISE_TYPE_ORDER[a.type] - EXERCISE_TYPE_ORDER[b.type];
      if (typeDiff !== 0) return typeDiff;
      return a.difficulty - b.difficulty;
    });
}

/**
 * Extract level-2 / level-3 markdown section headings from a unit's formalContent
 * so learners can preview what is inside a collapsed derivation block.
 */
export function extractFormalSectionTitles(formalContent: string): string[] {
  const titles: string[] = [];
  for (const rawLine of formalContent.split('\n')) {
    const trimmed = rawLine.trim();
    const match = trimmed.match(/^#{2,3}\s+(.+)$/);
    if (match) {
      const cleaned = cleanAcademicJargon(match[1].replace(/\*\*([^*]+)\*\*/g, '$1'));
      if (cleaned) titles.push(cleaned);
    }
  }
  return titles;
}

export function loadStudyFlowMode(): StudyFlowMode {
  try {
    const v2 = localStorage.getItem(STUDY_FLOW_STORAGE_KEY);
    if (v2) return normalizeStudyFlowMode(v2);
    const v1 = localStorage.getItem(LEGACY_STUDY_FLOW_STORAGE_KEY);
    if (v1) return normalizeStudyFlowMode(v1);
  } catch {
    // Ignore storage read errors in restricted environments
  }
  return 'guided';
}

export function saveStudyFlowMode(mode: StudyFlowMode): void {
  try {
    localStorage.setItem(STUDY_FLOW_STORAGE_KEY, mode);
  } catch {
    // Ignore storage write errors
  }
}

export function loadGuidedMaxStepMap(): Record<string, GuidedStep> {
  try {
    const raw = localStorage.getItem(GUIDED_PROGRESS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<string, GuidedStep> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v === 1 || v === 2 || v === 3 || v === 4) {
        clean[k] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveGuidedMaxStep(unitId: string, step: GuidedStep): Record<string, GuidedStep> {
  const current = loadGuidedMaxStepMap();
  const prev = current[unitId] ?? 1;
  const nextVal: GuidedStep = step > prev ? step : prev;
  const updated = { ...current, [unitId]: nextVal };
  try {
    localStorage.setItem(GUIDED_PROGRESS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage write errors
  }
  return updated;
}
