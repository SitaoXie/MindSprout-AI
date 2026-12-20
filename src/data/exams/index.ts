import type { ExamPaper } from '../../types/exam';
import { STAGE_1_AND_2_PAPERS } from './stage1And2Papers';
import { STAGE_3_AND_4_PAPERS } from './stage3And4Papers';
import { STAGE_5_PAPERS } from './stage5Papers';
import { COMPREHENSIVE_GRAND_PAPER } from './comprehensivePaper';

/**
 * 23 extra semi-open-book practice papers:
 * - 22 chapter papers (A & B per chapter for U01–U11)
 * - 1 comprehensive grand paper covering all 11 chapters (U01–U11)
 */
export const CHAPTER_EXAM_PAPERS: ExamPaper[] = [
  ...STAGE_1_AND_2_PAPERS,
  ...STAGE_3_AND_4_PAPERS,
  ...STAGE_5_PAPERS,
];

export const ALL_EXAM_PAPERS: ExamPaper[] = [
  ...CHAPTER_EXAM_PAPERS,
  COMPREHENSIVE_GRAND_PAPER,
];

export { COMPREHENSIVE_GRAND_PAPER };
