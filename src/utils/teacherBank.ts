import rawTeacherBank from '../data/teacherBank.json';
import type {
  TeacherBankFilter,
  TeacherBankProgressMap,
  TeacherBankStats,
  TeacherChapterCode,
  TeacherQuestion,
  TeacherQuestionCategory,
  TeacherQuestionProgress,
  TeacherQuestionStatus,
} from '../types/teacherBank';

export const TEACHER_BANK_STORAGE_KEY = 'infosci_teacher_bank_progress_v1';

export const TEACHER_QUESTIONS: TeacherQuestion[] = rawTeacherBank as TeacherQuestion[];

export const TEACHER_QUESTION_BY_NUMBER: ReadonlyMap<number, TeacherQuestion> = new Map(
  TEACHER_QUESTIONS.map((q) => [q.number, q]),
);

export const TEACHER_QUESTION_BY_ID: ReadonlyMap<string, TeacherQuestion> = new Map(
  TEACHER_QUESTIONS.map((q) => [q.id, q]),
);

export interface TeacherCategoryMeta {
  id: TeacherQuestionCategory;
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
}

export const TEACHER_CATEGORY_LIST: TeacherCategoryMeta[] = [
  {
    id: 'concept',
    label: '概念辨析',
    shortLabel: '概念',
    description: '核心定义、直觉对比、易混概念区分',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  {
    id: 'derivation',
    label: '推导证明',
    shortLabel: '推导',
    description: '定理链条、不等式证明、解析推导',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  {
    id: 'calculation',
    label: '定量计算',
    shortLabel: '计算',
    description: '数值求解、Huffman/DFT/Kalman/容量计算',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  {
    id: 'design',
    label: '方法设计',
    shortLabel: '设计',
    description: '编码/滤波/模型选择/搜索系统流程设计',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    id: 'case',
    label: '综合案例',
    shortLabel: '案例',
    description: '带 Background 真实工程场景的多问剖析',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  {
    id: 'essay',
    label: '开放论述',
    shortLabel: '论述',
    description: '半开卷大题、批判性辨析与理论权衡',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  {
    id: 'frontier',
    label: '前沿拓展',
    shortLabel: '前沿',
    description: '信息瓶颈、LLM 推理/对齐、具身智能与分子设计',
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
  },
];

export const TEACHER_CATEGORY_META: Record<TeacherQuestionCategory, TeacherCategoryMeta> =
  Object.fromEntries(TEACHER_CATEGORY_LIST.map((item) => [item.id, item])) as Record<
    TeacherQuestionCategory,
    TeacherCategoryMeta
  >;

export interface TeacherChapterMeta {
  code: TeacherChapterCode;
  title: string;
  shortTitle: string;
  courseChapterId?: string;
}

export const TEACHER_CHAPTER_LIST: TeacherChapterMeta[] = [
  { code: 'U01', title: '信息与系统导论', shortTitle: '导论与信息观', courseChapterId: 'ch01-intro' },
  { code: 'U02', title: '熵、互信息与散度', shortTitle: '熵与互信息', courseChapterId: 'ch02-entropy' },
  { code: 'U03', title: '信源编码与 AEP', shortTitle: '信源与压缩', courseChapterId: 'ch03-source-coding' },
  { code: 'U04', title: '信道容量与编码定理', shortTitle: '信道容量', courseChapterId: 'ch04-channel' },
  { code: 'U05', title: '信息瓶颈与前沿 AI', shortTitle: 'IB 与 LLM', courseChapterId: 'ch05-ib-ai' },
  { code: 'U06', title: '统计估计与最大熵', shortTitle: '估计与最大熵', courseChapterId: 'ch06-estimation' },
  { code: 'U07', title: 'MDL、NML 与通用编码', shortTitle: 'MDL 与模型选择', courseChapterId: 'ch07-mdl' },
  { code: 'U08', title: '傅里叶变换与频域滤波', shortTitle: '傅里叶与 LTI', courseChapterId: 'ch08-fourier' },
  { code: 'U09', title: '采样定理、DFT 与 FFT', shortTitle: '采样与 FFT', courseChapterId: 'ch09-sampling' },
  { code: 'U10', title: '卡尔曼滤波与状态估计', shortTitle: '卡尔曼滤波', courseChapterId: 'ch10-kalman' },
  { code: 'BIO', title: '生物信息、搜索与具身', shortTitle: '生信与搜索' },
  { code: 'CROSS', title: '跨章节综合与系统设计', shortTitle: '跨章综合' },
];

export const TEACHER_CHAPTER_META: Record<TeacherChapterCode, TeacherChapterMeta> =
  Object.fromEntries(TEACHER_CHAPTER_LIST.map((item) => [item.code, item])) as Record<
    TeacherChapterCode,
    TeacherChapterMeta
  >;

export function loadTeacherBankProgress(): TeacherBankProgressMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(TEACHER_BANK_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as TeacherBankProgressMap;
  } catch {
    return {};
  }
}

export function saveTeacherBankProgress(progress: TeacherBankProgressMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TEACHER_BANK_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

export function updateTeacherQuestionProgress(
  prev: TeacherBankProgressMap,
  questionId: string,
  patch: Partial<TeacherQuestionProgress>,
): TeacherBankProgressMap {
  const existing = prev[questionId] ?? {
    status: 'unseen' as TeacherQuestionStatus,
    bookmarked: false,
    attempts: 0,
    updatedAt: Date.now(),
  };
  return {
    ...prev,
    [questionId]: {
      ...existing,
      ...patch,
      updatedAt: Date.now(),
    },
  };
}

export function getQuestionStatus(
  progress: TeacherBankProgressMap,
  questionId: string,
): TeacherQuestionStatus {
  return progress[questionId]?.status ?? 'unseen';
}

export function filterTeacherQuestions(
  questions: TeacherQuestion[],
  progress: TeacherBankProgressMap,
  filter: TeacherBankFilter,
): TeacherQuestion[] {
  const rawQuery = (filter.query ?? '').trim();
  const qNumMatch = rawQuery.match(/^q?#?(\d{1,4})$/i);
  const exactNum = qNumMatch ? Number(qNumMatch[1]) : null;
  const tokens = rawQuery
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  return questions.filter((item) => {
    if (filter.chapterCode && filter.chapterCode !== 'ALL' && item.chapterCode !== filter.chapterCode) {
      return false;
    }
    if (filter.category && filter.category !== 'ALL' && item.category !== filter.category) {
      return false;
    }
    if (filter.status && filter.status !== 'all') {
      const rec = progress[item.id];
      const st = rec?.status ?? 'unseen';
      if (filter.status === 'bookmarked' && !rec?.bookmarked) return false;
      if (filter.status === 'withMath' && !item.hasMath) return false;
      if (
        (filter.status === 'unseen' || filter.status === 'review' || filter.status === 'mastered') &&
        st !== filter.status
      ) {
        return false;
      }
    }
    if (rawQuery) {
      if (exactNum !== null && item.number === exactNum) return true;
      const haystack = [
        `q${item.number}`,
        String(item.number),
        item.chapterCode,
        TEACHER_CHAPTER_META[item.chapterCode]?.title ?? '',
        TEACHER_CATEGORY_META[item.category]?.label ?? '',
        item.tags.join(' '),
        item.prompt,
        item.answer,
      ]
        .join(' ')
        .toLowerCase();
      return tokens.every((tok) => haystack.includes(tok));
    }
    return true;
  });
}

export function computeTeacherBankStats(
  questions: TeacherQuestion[],
  progress: TeacherBankProgressMap,
): TeacherBankStats {
  const byChapter = Object.fromEntries(
    TEACHER_CHAPTER_LIST.map((ch) => [ch.code, { total: 0, mastered: 0, review: 0 }]),
  ) as Record<TeacherChapterCode, { total: number; mastered: number; review: number }>;

  const byCategory = Object.fromEntries(
    TEACHER_CATEGORY_LIST.map((cat) => [cat.id, { total: 0, mastered: 0 }]),
  ) as Record<TeacherQuestionCategory, { total: number; mastered: number }>;

  let mastered = 0;
  let review = 0;
  let unseen = 0;
  let bookmarked = 0;
  let withMath = 0;

  for (const q of questions) {
    const rec = progress[q.id];
    const st = rec?.status ?? 'unseen';
    if (st === 'mastered') mastered += 1;
    else if (st === 'review') review += 1;
    else unseen += 1;

    if (rec?.bookmarked) bookmarked += 1;
    if (q.hasMath) withMath += 1;

    const chBucket = byChapter[q.chapterCode];
    if (chBucket) {
      chBucket.total += 1;
      if (st === 'mastered') chBucket.mastered += 1;
      else if (st === 'review') chBucket.review += 1;
    }

    const catBucket = byCategory[q.category];
    if (catBucket) {
      catBucket.total += 1;
      if (st === 'mastered') catBucket.mastered += 1;
    }
  }

  return {
    total: questions.length,
    mastered,
    review,
    unseen,
    bookmarked,
    withMath,
    byChapter,
    byCategory,
  };
}

export function pickTeacherQuestionCandidate(
  questions: TeacherQuestion[],
  progress: TeacherBankProgressMap,
  options: {
    chapterCode?: TeacherChapterCode | 'ALL';
    category?: TeacherQuestionCategory | 'ALL';
    query?: string;
    onlyUnmastered?: boolean;
    excludeNumbers?: number[];
    seed?: number;
  } = {},
): TeacherQuestion | null {
  const excludeSet = new Set(options.excludeNumbers ?? []);
  let pool = filterTeacherQuestions(questions, progress, {
    chapterCode: options.chapterCode,
    category: options.category,
    query: options.query,
  }).filter((q) => !excludeSet.has(q.number));

  if (options.onlyUnmastered) {
    const unmastered = pool.filter((q) => getQuestionStatus(progress, q.id) !== 'mastered');
    if (unmastered.length > 0) pool = unmastered;
  }

  if (pool.length === 0) return null;

  // Prefer review items first when available, then unseen, then any
  const reviewPool = pool.filter((q) => getQuestionStatus(progress, q.id) === 'review');
  const preferred = reviewPool.length > 0 ? reviewPool : pool;

  const idx =
    typeof options.seed === 'number'
      ? Math.abs(Math.floor(options.seed)) % preferred.length
      : Math.floor(Math.random() * preferred.length);
  return preferred[idx] ?? preferred[0];
}
