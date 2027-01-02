import { AnswerOption, Prisma } from "@prisma/client";
import { ApiError } from "../lib/errors";
import { toAttemptSummary, type AttemptSummary } from "../lib/examTypes";
import { isAttemptOpen } from "../lib/examUtils";
import { buildBreakdown, computeScore, type MarkingScheme } from "../lib/scoring";
import { prisma } from "../lib/prisma";
import { getOwnedAttempt, attemptWithAnswers, markingSchemeFor, type AnswerWithQuestion } from "./attempt";
import { scheduleDueAt } from "./vault";

/** A marked answer as shown on the results page — includes the answer key and explanation. */
export interface ReviewAnswer {
  questionId: string;
  position: number;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctAnswer: AnswerOption;
  selectedOption: AnswerOption | null;
  isCorrect: boolean;
  isMarkedForReview: boolean;
  explanation: string;
  isPlaceholder: boolean;
  subjectId: string;
  subject: string;
  topicId: string;
  topic: string;
}

export interface AttemptResult {
  attempt: AttemptSummary;
  marking: MarkingScheme;
  /** True when the caller gets only the basic scorecard (Free plan). */
  reviewLocked: boolean;
  breakdown: { subjects: ReturnType<typeof buildBreakdown>["subjects"]; topics: ReturnType<typeof buildBreakdown>["topics"] };
  answers: ReviewAnswer[];
}

function toReviewAnswer(a: AnswerWithQuestion): ReviewAnswer {
  const q = a.question;
  return {
    questionId: q.id,
    position: a.position,
    question: q.question,
    optionA: q.optionA,
    optionB: q.optionB,
    optionC: q.optionC,
    optionD: q.optionD,
    correctAnswer: q.correctAnswer,
    selectedOption: a.selectedOption,
    isCorrect: a.isCorrect === true,
    isMarkedForReview: a.isMarkedForReview,
    explanation: q.explanation,
    isPlaceholder: q.isPlaceholder,
    subjectId: q.subjectId,
    subject: q.subject.name,
    topicId: q.topicId,
    topic: q.topic.name,
  };
}

/**
 * Writes every wrong/skipped question into the Mistake Vault in a constant
 * number of batched queries. Doing one upsert per answer made a 100-question
 * submit ~100 sequential network round-trips inside the transaction, which on
 * a remote database (Neon) could exceed Prisma's default 5s interactive
 * transaction timeout and fail with P2028.
 */
async function recordMistakes(
  tx: Prisma.TransactionClient,
  userId: string,
  wrongIds: string[],
  skippedIds: string[],
  now: Date,
) {
  if (wrongIds.length + skippedIds.length === 0) return;

  // A miss (wrong or skipped) restarts the spaced-repetition schedule at
  // stage 0 — due for review one day later. Update existing rows first:
  // wrong answers bump wrongCount, skipped leave it alone. A mastered
  // question answered wrong again goes back to ACTIVE.
  const dueAfterMiss = scheduleDueAt(0, now);
  if (wrongIds.length) {
    await tx.mistakeVault.updateMany({
      where: { userId, questionId: { in: wrongIds } },
      data: { wrongCount: { increment: 1 }, status: "ACTIVE", stage: 0, lastAttemptedAt: now, dueAt: dueAfterMiss },
    });
  }
  if (skippedIds.length) {
    await tx.mistakeVault.updateMany({
      where: { userId, questionId: { in: skippedIds } },
      data: { status: "ACTIVE", stage: 0, lastAttemptedAt: now, dueAt: dueAfterMiss },
    });
  }

  // Then insert the missing rows; duplicates are ignored so the increments above stand.
  await tx.mistakeVault.createMany({
    data: [
      ...wrongIds.map((questionId) => ({ userId, questionId, wrongCount: 1, stage: 0, status: "ACTIVE" as const, lastAttemptedAt: now, dueAt: dueAfterMiss })),
      ...skippedIds.map((questionId) => ({ userId, questionId, wrongCount: 0, stage: 0, status: "ACTIVE" as const, lastAttemptedAt: now, dueAt: dueAfterMiss })),
    ],
    skipDuplicates: true,
  });
}

/**
 * Marks an attempt inside a single transaction: scores +marksCorrect /
 * marksWrong / 0, persists counts, computes isCorrect per answer and updates
 * the Mistake Vault. Idempotent — a second call returns the stored result.
 * Safe under concurrency — the attempt is claimed atomically first.
 */
export async function submitExam(userId: string, attemptId: string): Promise<AttemptSummary> {
  return prisma.$transaction(async (tx): Promise<AttemptSummary> => {
    const claimed = await tx.examAttempt.updateMany({
      where: { id: attemptId, userId, status: "IN_PROGRESS" },
      data: { status: "SUBMITTED" },
    });
    if (claimed.count === 0) {
      const existing = await tx.examAttempt.findUnique({ where: { id: attemptId } });
      if (!existing || existing.userId !== userId) throw new ApiError(404, "Exam attempt not found");
      return toAttemptSummary(existing); // already submitted
    }

    const attempt = await tx.examAttempt.findUnique({ where: { id: attemptId }, ...attemptWithAnswers });
    if (!attempt) throw new ApiError(404, "Exam attempt not found");
    const marking = await markingSchemeFor(tx, attempt.mode);
    const result = computeScore(
      attempt.answers.map((a) => ({ selected: a.selectedOption, correct: a.question.correctAnswer })),
      marking,
    );

    const now = new Date();
    await tx.examAttempt.update({
      where: { id: attemptId },
      data: {
        submittedAt: now,
        totalQuestions: result.totalQuestions,
        correctCount: result.correctCount,
        incorrectCount: result.incorrectCount,
        unansweredCount: result.unansweredCount,
        score: result.score,
        percentage: result.percentage,
        passed: result.passed,
      },
    });

    const ids = { correct: [] as string[], wrong: [] as string[], skipped: [] as string[] };
    for (const a of attempt.answers) {
      if (a.selectedOption === null) ids.skipped.push(a.questionId);
      else if (a.selectedOption === a.question.correctAnswer) ids.correct.push(a.questionId);
      else ids.wrong.push(a.questionId);
    }
    if (ids.correct.length) {
      await tx.attemptAnswer.updateMany({ where: { attemptId, questionId: { in: ids.correct } }, data: { isCorrect: true } });
    }
    if (ids.wrong.length + ids.skipped.length) {
      await tx.attemptAnswer.updateMany({
        where: { attemptId, questionId: { in: [...ids.wrong, ...ids.skipped] } },
        data: { isCorrect: false },
      });
    }

    if (attempt.mode === "MISTAKE_VAULT") {
      // A correct vault review advances the spaced-repetition stage:
      // 0 → 1 (due in 3d), 1 → 2 (due in 7d), 2 → MASTERED. The buckets
      // are disjoint by stage, but the 1 → 2 update must run after the
      // master bucket so it cannot re-capture rows it just advanced.
      if (ids.correct.length) {
        await tx.mistakeVault.updateMany({
          where: { userId, questionId: { in: ids.correct }, status: "ACTIVE", stage: { gte: 2 } },
          data: { status: "MASTERED", lastAttemptedAt: now, dueAt: now },
        });
        await tx.mistakeVault.updateMany({
          where: { userId, questionId: { in: ids.correct }, status: "ACTIVE", stage: 1 },
          data: { stage: 2, lastAttemptedAt: now, dueAt: scheduleDueAt(2, now) },
        });
        await tx.mistakeVault.updateMany({
          where: { userId, questionId: { in: ids.correct }, status: "ACTIVE", stage: 0 },
          data: { stage: 1, lastAttemptedAt: now, dueAt: scheduleDueAt(1, now) },
        });
      }
    }
    await recordMistakes(tx, userId, ids.wrong, ids.skipped, now);

    return toAttemptSummary({
      ...attempt,
      status: "SUBMITTED",
      submittedAt: now,
      totalQuestions: result.totalQuestions,
      correctCount: result.correctCount,
      incorrectCount: result.incorrectCount,
      unansweredCount: result.unansweredCount,
      score: result.score,
      percentage: result.percentage,
      passed: result.passed,
    });
  }, { maxWait: 10_000, timeout: 20_000 });
}

/** Result for the results page. Auto-submits an expired attempt first. */
export async function getResult(
  userId: string,
  attemptId: string,
  options: { includeReview?: boolean } = {},
): Promise<AttemptResult> {
  const attempt = await getOwnedAttempt(userId, attemptId);
  if (attempt.status === "IN_PROGRESS") {
    if (isAttemptOpen(attempt)) throw new ApiError(409, "This exam is still in progress", { attemptId }, "EXAM_IN_PROGRESS");
    await submitExam(userId, attemptId);
  }
  const marked = await getOwnedAttempt(userId, attemptId);
  const marking = await markingSchemeFor(prisma, marked.mode);
  const includeReview = options.includeReview !== false;
  return {
    attempt: toAttemptSummary(marked),
    marking,
    reviewLocked: !includeReview,
    // The Free plan gets the basic scorecard only: no subject/topic breakdown
    // and no per-question answer review with explanations.
    breakdown: includeReview
      ? buildBreakdown(
          marked.answers.map((a) => ({
            selected: a.selectedOption,
            correct: a.question.correctAnswer,
            subjectId: a.question.subjectId,
            subject: a.question.subject.name,
            topicId: a.question.topicId,
            topic: a.question.topic.name,
          })),
          marking,
        )
      : { subjects: [], topics: [] },
    answers: includeReview ? marked.answers.map(toReviewAnswer) : [],
  };
}
