import { Prisma } from "@prisma/client";
import { ApiError } from "../lib/errors";
import { round2, type MarkingScheme, VAULT_MARKING } from "../lib/scoring";
import { prisma } from "../lib/prisma";
import type { ConfigMode } from "../lib/schemas";

// Each answer together with its question text and subject/topic names.
const questionInclude = {
  question: {
    include: { subject: { select: { id: true, name: true } }, topic: { select: { id: true, name: true } } },
  },
} as const satisfies Prisma.AttemptAnswerInclude;

export type AnswerWithQuestion = Prisma.AttemptAnswerGetPayload<{ include: typeof questionInclude }>;

// Query args: an attempt plus its answers in exam order.
export const attemptWithAnswers = {
  include: { answers: { include: questionInclude, orderBy: { position: "asc" } } },
} as const satisfies Prisma.ExamAttemptDefaultArgs;

export type AttemptWithAnswers = Prisma.ExamAttemptGetPayload<typeof attemptWithAnswers>;

export async function getOwnedAttempt(userId: string, attemptId: string): Promise<AttemptWithAnswers> {
  const attempt = await prisma.examAttempt.findUnique({ where: { id: attemptId }, ...attemptWithAnswers });
  // 404 (not 403) so attempt ids of other users can't be probed.
  if (!attempt || attempt.userId !== userId) throw new ApiError(404, "Exam attempt not found");
  return attempt;
}

export const DEFAULT_MARKING: MarkingScheme = { marksCorrect: 1, marksWrong: -0.5, passPercentage: 40 };

/**
 * Marking scheme for an attempt's mode. Exams use their ExamConfig;
 * Mistake Vault retries are practice, so wrong answers cost nothing.
 */
export async function markingSchemeFor(tx: Prisma.TransactionClient, mode: string): Promise<MarkingScheme> {
  if (mode === "MISTAKE_VAULT") return VAULT_MARKING;
  const config = await tx.examConfig.findUnique({ where: { mode: mode as ConfigMode } });
  if (!config) return DEFAULT_MARKING;
  return {
    marksCorrect: round2(config.marksCorrect),
    marksWrong: round2(config.marksWrong),
    passPercentage: config.passPercentage,
  };
}
