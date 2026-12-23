export type FormulaMasteryLevel = 'unseen' | 'shaky' | 'mastered';

export interface FormulaMasteryEntry {
  level: FormulaMasteryLevel;
  updatedAt: number;
  reviewCount: number;
}

export type FormulaMasteryMap = Record<string, FormulaMasteryEntry>;

export interface FormulaCatalogItem {
  id: string;
  chapterId: string;
  chapterCode: string;
  chapterTitle: string;
  chapterOrder: number;
  unitId: string;
  unitTitle: string;
  title: string;
  formula: string;
  plainRead: string;
  condition?: string;
  source: 'guide' | 'memory' | 'merged';
  chainIds: string[];
}

export interface FormulaChainStep {
  id: string;
  stepNo: number;
  chapterId: string;
  chapterCode: string;
  unitId: string;
  title: string;
  formula: string;
  memoryHook: string;
  bridgeToNext?: string;
  examTrap?: string;
}

export interface FormulaChain {
  id: string;
  indexLabel: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  chaptersCovered: string[];
  bigPicture: string;
  steps: FormulaChainStep[];
}

export interface FormulaQuickConstant {
  expr: string;
  value: string;
  note: string;
}

export interface FormulaStats {
  total: number;
  mastered: number;
  shaky: number;
  unseen: number;
  masteredPct: number;
  byChapter: Record<string, { total: number; mastered: number; shaky: number }>;
}
