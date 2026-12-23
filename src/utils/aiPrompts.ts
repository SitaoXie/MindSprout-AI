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

/**
 * Builds an AI tutor prompt to help the learner deeply memorize a single formula
 * via intuition, derivation anchor, and exam traps.
 */
export function buildFormulaAskAIPrompt(params: {
  chapterCode: string;
  title: string;
  formula: string;
  plainRead?: string;
  condition?: string;
  bridgeToNext?: string;
}): string {
  const lines: string[] = [
    `我正在背诵【${params.chapterCode} · ${params.title}】这条公式，请用“一句话直觉 + 推导来源 + 考场秒记口诀”帮我彻底记住它：`,
    '',
    `公式：${params.formula}`,
  ];

  if (params.plainRead) {
    lines.push(`核心直觉：${params.plainRead}`);
  }
  if (params.condition) {
    lines.push(`适用条件/易错点：${params.condition}`);
  }
  if (params.bridgeToNext) {
    lines.push(`下游串联：${params.bridgeToNext}`);
  }

  lines.push(
    '',
    '请再给我出一道极短的心算小例子验证我会用它，并告诉我闭卷默写时最容易漏掉的符号或系数！',
  );
  return lines.join('\n');
}

/**
 * Builds an AI tutor prompt to walk through an entire cross-chapter formula chain in one shot.
 */
export function buildFormulaChainAskAIPrompt(params: {
  chainTitle: string;
  chaptersCovered: string[];
  stepTitles: string[];
}): string {
  return [
    `我想一口气串记【${params.chainTitle}】（覆盖 ${params.chaptersCovered.join(' → ')}）：`,
    '',
    params.stepTitles.map((t, idx) => `${idx + 1}. ${t}`).join('\n'),
    '',
    '请像串糖葫芦一样，用最短的逻辑主线告诉我怎么从第 1 条公式一路推到最后一条，让我考场忘掉中间某一条也能现场推出来！',
  ].join('\n');
}

/**
 * Builds an AI sidebar prompt to deeply unpack a proofread question from the 1,044 teacher bank.
 */
export function buildTeacherQuestionAskAIPrompt(params: {
  number: number;
  chapterLabel: string;
  categoryLabel: string;
  prompt: string;
  answer: string;
  userDraft?: string;
}): string {
  const lines: string[] = [
    `请帮我用中文彻底讲透老师练习题库第 Q${params.number} 题（${params.chapterLabel} · ${params.categoryLabel}），拆清核心直觉、数学推导步骤和考试易错点：`,
    '',
    `【原题】\n${params.prompt}`,
  ];

  if (params.userDraft?.trim()) {
    lines.push('', `【我的思路/草稿】\n${params.userDraft.trim()}`);
  }

  lines.push(
    '',
    `【参考答案】\n${params.answer}`,
    '',
    params.userDraft?.trim()
      ? '请先指出我思路里对的和漏掉的地方，再对照参考答案逐步讲清每个公式或结论是怎么来的。'
      : '请先用大白话讲清楚这道题在考什么物理/信息直觉，再逐问展开推导与记忆钩子。',
  );

  return lines.join('\n');
}

/**
 * Builds a mission prompt to hand a specific teacher question or chapter subset to the AI Tutor Agent.
 */
export function buildTeacherQuestionAgentMission(params: {
  questionNumber?: number;
  chapterCode?: string;
  chapterLabel?: string;
  categoryLabel?: string;
  userDraft?: string;
}): string {
  if (typeof params.questionNumber === 'number') {
    const base = `请调用 pick_teacher_question 抽出老师题库第 Q${params.questionNumber} 题对我进行对话式实战辅导（先不要直接剧透完整答案，而是出题并引导我分步作答与追问）。`;
    if (params.userDraft?.trim()) {
      return `${base}\n\n我已经先写了一版草稿，请顺便先点评我的思路再出题追问：\n${params.userDraft.trim()}`;
    }
    return base;
  }

  const scopeParts = [
    params.chapterCode && params.chapterCode !== 'ALL'
      ? `${params.chapterCode}（${params.chapterLabel ?? params.chapterCode}）`
      : '全课程薄弱章节',
    params.categoryLabel && params.categoryLabel !== '全部题型' ? `「${params.categoryLabel}」` : '',
  ].filter(Boolean);

  return `请先用 search_teacher_bank 查看老师 1044 题库中 ${scopeParts.join(' · ')} 的未掌握题目，然后调用 pick_teacher_question 挑一道最具代表性的原题考我，等我作答后按步骤批改并追问！`;
}


