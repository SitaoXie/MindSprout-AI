export type TeacherQuestionCategory =
  | 'concept'
  | 'derivation'
  | 'calculation'
  | 'design'
  | 'case'
  | 'essay'
  | 'frontier';

export type TeacherChapterCode =
  | 'U01'
  | 'U02'
  | 'U03'
  | 'U04'
  | 'U05'
  | 'U06'
  | 'U07'
  | 'U08'
  | 'U09'
  | 'U10'
  | 'BIO'
  | 'CROSS';

export interface TeacherQuestion {
  id: string;
  number: number;
  chapterCode: TeacherChapterCode;
  category: TeacherQuestionCategory;
  prompt: string;
  answer: string;
  hasMath: boolean;
  hasSubparts: boolean;
  proofread: boolean;
  tags: string[];
}

export type TeacherQuestionStatus = 'unseen' | 'review' | 'mastered';

export interface TeacherQuestionProgress {
  status: TeacherQuestionStatus;
  bookmarked?: boolean;
  draft?: string;
  attempts?: number;
  updatedAt: number;
}

export type TeacherBankProgressMap = Record<string, TeacherQuestionProgress>;

export type TeacherStatusFilter =
  | 'all'
  | 'unseen'
  | 'review'
  | 'mastered'
  | 'bookmarked'
  | 'withMath';

export interface TeacherBankFilter {
  chapterCode?: TeacherChapterCode | 'ALL';
  category?: TeacherQuestionCategory | 'ALL';
  status?: TeacherStatusFilter;
  query?: string;
}

export interface TeacherBankStats {
  total: number;
  mastered: number;
  review: number;
  unseen: number;
  bookmarked: number;
  withMath: number;
  byChapter: Record<TeacherChapterCode, { total: number; mastered: number; review: number }>;
  byCategory: Record<TeacherQuestionCategory, { total: number; mastered: number }>;
}
