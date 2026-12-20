import type { ExamQuestion, ExamUserAnswer } from '../types/exam';
import type { Exercise, ExerciseOption } from '../types/learning';

const EXERCISE_TYPE_LABEL: Record<Exercise['type'], string> = {
  choice: '单选题',
  multi: '多选题',
  calculation: '计算题',
  proof: '证明/论述题',
};

const EXAM_TYPE_LABEL: Record<ExamQuestion['type'], string> = {
  numeric: '数值手算',
  choice: '单选题',
  multi: '多选题',
};

/**
 * Formats multiple-choice options as readable lettered lines (`A. ...`).
 */
export function formatChoiceOptions(options?: ExerciseOption[]): string {
  if (!options || options.length === 0) return '';
  return options.map((opt) => `${opt.id}. ${opt.text}`).join('\n');
}

/**
 * Builds the AI tutor prompt for a curriculum ExerciseCard (chapter bank, inline drills,
 * mistake trainer, review center), always including all choice options when present.
 */
export function buildExerciseAskAIPrompt(
  exercise: Exercise,
  selectedOptionIds: string[] = [],
  hasSubmitted = false,
): string {
  const typeLabel = EXERCISE_TYPE_LABEL[exercise.type];
  const optionsBlock = formatChoiceOptions(exercise.options);

  const lines: string[] = [
    '请帮我拆解这道题的解题思路与最容易踩的坑（不要直接跳过推导）：',
    '',
    `【${exercise.title}】（${typeLabel}）`,
    exercise.prompt,
  ];

  if (optionsBlock) {
    lines.push('', '选项：', optionsBlock);
    if (selectedOptionIds.length > 0) {
      lines.push(
        '',
        `${hasSubmitted ? '我刚才提交的选择' : '我当前倾向选择'}：${selectedOptionIds.join('、')}`,
      );
    }
    lines.push('', '请逐项分析各个选项为什么对或为什么错，帮我彻底避开干扰项！');
  }

  return lines.join('\n');
}

/**
 * Builds the AI tutor prompt for a SemiOpenExamStudio question, always including
 * all choice options when the question is single-choice or multi-choice.
 */
export function buildExamQuestionAskAIPrompt(params: {
  paperTitle: string;
  questionIndex: number;
  question: ExamQuestion;
  userAnswer?: ExamUserAnswer;
}): string {
  const { paperTitle, questionIndex, question, userAnswer } = params;
  const typeLabel = EXAM_TYPE_LABEL[question.type];
  const optionsBlock = formatChoiceOptions(question.options);

  const userStr =
    question.type === 'numeric'
      ? userAnswer?.numericInput?.trim() || '未填写'
      : (userAnswer?.selectedOptionIds ?? []).join('、') || '未选择';

  const lines: string[] = [
    `我在半开卷刷《${paperTitle}》第 ${questionIndex} 题（${typeLabel}）时想彻底搞懂：`,
    '',
    `题目：${question.prompt}`,
  ];

  if (optionsBlock) {
    lines.push('', '选项：', optionsBlock);
  }

  lines.push(
    '',
    `我的作答：${userStr}`,
    `标准答案：${question.displayAnswer}`,
    `对应公式：${question.formulaRef}`,
    '',
    optionsBlock
      ? '请用大白话+直观例子拆解这道题的公式来源，并逐个说明每个选项为什么对或错，帮我记住！'
      : '请用大白话+直观例子拆解这道题的公式来源和最容易踩的坑，帮我记住！',
  );

  return lines.join('\n');
}
