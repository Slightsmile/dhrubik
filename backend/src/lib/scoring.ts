import { AnswerOption } from "@prisma/client";

/**
 * Pure marking logic. Correct = +marksCorrect, wrong = marksWrong (negative),
 * unanswered = 0. Percentage is net score over the maximum possible score.
 */
export interface MarkInput {
  selected: AnswerOption | null;
  correct: AnswerOption;
}

export interface MarkingScheme {
  marksCorrect: number;
  marksWrong: number;
  passPercentage: number;
}

export interface ScoreResult {
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  score: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
}

/** Marking used for Mistake Vault retries: practice, so no negative marking. */
export const VAULT_MARKING: MarkingScheme = { marksCorrect: 1, marksWrong: 0, passPercentage: 40 };

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function computeScore(answers: readonly MarkInput[], scheme: MarkingScheme): ScoreResult {
  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;

  for (const { selected, correct } of answers) {
    if (selected === null) unansweredCount += 1;
    else if (selected === correct) correctCount += 1;
    else incorrectCount += 1;
  }

  const maxScore = answers.length * scheme.marksCorrect;
  const score = round2(correctCount * scheme.marksCorrect + incorrectCount * scheme.marksWrong);
  const percentage = maxScore > 0 ? round2((score / maxScore) * 100) : 0;

  return {
    totalQuestions: answers.length,
    correctCount,
    incorrectCount,
    unansweredCount,
    score,
    maxScore,
    percentage,
    passed: percentage >= scheme.passPercentage,
  };
}

export interface GroupedInput extends MarkInput {
  subjectId: string;
  subject: string;
  topicId: string;
  topic: string;
}

export interface BreakdownRow {
  id: string;
  name: string;
  subjectId?: string;
  subject?: string;
  total: number;
  correct: number;
  incorrect: number;
  unanswered: number;
  /** Correct ÷ answered, as a percentage (0 when nothing was answered). */
  accuracy: number;
  score: number;
}

interface Tally {
  total: number;
  correct: number;
  incorrect: number;
  unanswered: number;
}

const emptyTally = (): Tally => ({ total: 0, correct: 0, incorrect: 0, unanswered: 0 });

function add(tally: Tally, a: MarkInput) {
  tally.total += 1;
  if (a.selected === null) tally.unanswered += 1;
  else if (a.selected === a.correct) tally.correct += 1;
  else tally.incorrect += 1;
}

function toRow(id: string, group: readonly GroupedInput[], scheme: MarkingScheme, byTopic: boolean): BreakdownRow {
  const t: Tally = emptyTally();
  for (const a of group) add(t, a);
  const first = group[0];
  const answered = t.correct + t.incorrect;
  return {
    id,
    name: byTopic ? first.topic : first.subject,
    ...(byTopic && { subjectId: first.subjectId, subject: first.subject }),
    ...t,
    accuracy: answered > 0 ? round2((t.correct / answered) * 100) : 0,
    score: round2(t.correct * scheme.marksCorrect + t.incorrect * scheme.marksWrong),
  };
}

/** Subject-wise and topic-wise accuracy for the results page. */
export function buildBreakdown(answers: readonly GroupedInput[], scheme: MarkingScheme) {
  const groupBy = (key: (a: GroupedInput) => string) => {
    const groups = new Map<string, GroupedInput[]>();
    for (const a of answers) {
      const list = groups.get(key(a));
      if (list) list.push(a);
      else groups.set(key(a), [a]);
    }
    return [...groups];
  };

  const mostQuestionsFirst = (x: BreakdownRow, y: BreakdownRow) => y.total - x.total || x.name.localeCompare(y.name);

  return {
    subjects: groupBy((a) => a.subjectId)
      .map(([id, group]) => toRow(id, group, scheme, false))
      .sort(mostQuestionsFirst),
    topics: groupBy((a) => a.topicId)
      .map(([id, group]) => toRow(id, group, scheme, true))
      .sort(mostQuestionsFirst),
  };
}
