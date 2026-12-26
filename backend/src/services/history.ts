import { Prisma } from "@prisma/client";
import { buildBreakdown, type BreakdownRow, type MarkingScheme } from "../lib/scoring";
import { prisma } from "../lib/prisma";
import { DEFAULT_MARKING } from "./attempt";

// Only the user's own submitted Full Mock / Quick Run attempts feed the
// analysis — vault retries are practice on questions already seen.
const EXAM_MODES = ["FULL_MOCK", "QUICK_RUN"] as const;

const historyArgs = (userId: string) =>
  ({
    where: { attempt: { userId, mode: { in: [...EXAM_MODES] }, status: "SUBMITTED" } },
    select: {
      selectedOption: true,
      question: {
        select: {
          correctAnswer: true,
          subjectId: true,
          topicId: true,
          subject: { select: { name: true } },
          topic: { select: { name: true } },
        },
      },
    },
  }) satisfies Prisma.AttemptAnswerFindManyArgs;

export interface UserStats {
  /** Submitted Full Mock / Quick Run attempts. */
  attempts: number;
  questionsSeen: number;
  /** Correct ÷ answered across every submitted exam, as a percentage. */
  overallAccuracy: number;
  subjects: BreakdownRow[];
  topics: BreakdownRow[];
  targetBcsBatch: string | null;
}

/** Aggregated subject/topic history for a user — the input to weakness analysis. */
export async function getUserStats(userId: string, scheme: MarkingScheme = DEFAULT_MARKING): Promise<UserStats> {
  const [answers, attempts, user] = await Promise.all([
    prisma.attemptAnswer.findMany(historyArgs(userId)),
    prisma.examAttempt.count({ where: { userId, mode: { in: [...EXAM_MODES] }, status: "SUBMITTED" } }),
    prisma.user.findUnique({ where: { id: userId }, select: { targetBcsBatch: true } }),
  ]);

  const breakdown = buildBreakdown(
    answers.map((a) => ({
      selected: a.selectedOption,
      correct: a.question.correctAnswer,
      subjectId: a.question.subjectId,
      subject: a.question.subject.name,
      topicId: a.question.topicId,
      topic: a.question.topic.name,
    })),
    scheme,
  );

  const correct = answers.filter((a) => a.selectedOption !== null && a.selectedOption === a.question.correctAnswer).length;
  const answered = answers.filter((a) => a.selectedOption !== null).length;

  return {
    attempts,
    questionsSeen: answers.length,
    overallAccuracy: answered > 0 ? Math.round((correct / answered) * 1000) / 10 : 0,
    subjects: breakdown.subjects,
    topics: breakdown.topics,
    targetBcsBatch: user?.targetBcsBatch ?? null,
  };
}
