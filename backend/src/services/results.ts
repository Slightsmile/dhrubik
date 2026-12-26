import { AnswerOption, Prisma } from "@prisma/client";
import { ApiError } from "../lib/errors";
import { toAttemptSummary, type AttemptSummary } from "../lib/examTypes";
import { isAttemptOpen } from "../lib/examUtils";
import { buildBreakdown, computeScore, type MarkingScheme } from "../lib/scoring";
import { prisma } from "../lib/prisma";
import { getOwnedAttempt, attemptWithAnswers, markingSchemeFor, type AnswerWithQuestion } from "./attempt";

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

async function recordMistake(tx: Prisma.TransactionClient, userId: string, questionId: string, outcome: "wrong" | "skipped") {
  await tx.mistakeVault.upsert({
    where: { userId_questionId: { userId, questionId } },
    // A mastered question answered wrong again goes back to ACTIVE.
    update: { wrongCount: outcome === "wrong" ? { increment: 1 } : undefined, status: "ACTIVE", lastAttemptedAt: new Date() },
    create: { userId, questionId, wrongCount: outcome === "wrong" ? 1 : 0, status: "ACTIVE", lastAttemptedAt: new Date() },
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
      // Answering a vault question correctly graduates it to MASTERED.
      if (ids.correct.length) {
        await tx.mistakeVault.updateMany({
          where: { userId, questionId: { in: ids.correct }, status: "ACTIVE" },
          data: { status: "MASTERED", lastAttemptedAt: now },
        });
      }
    }
    for (const id of ids.wrong) await recordMistake(tx, userId, id, "wrong");
    for (const id of ids.skipped) await recordMistake(tx, userId, id, "skipped");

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
  });
}

/** Full result for the results page. Auto-submits an expired attempt first. */
export async function getResult(userId: string, attemptId: string): Promise<AttemptResult> {
  const attempt = await getOwnedAttempt(userId, attemptId);
  if (attempt.status === "IN_PROGRESS") {
    if (isAttemptOpen(attempt)) throw new ApiError(409, "This exam is still in progress", { attemptId }, "EXAM_IN_PROGRESS");
    await submitExam(userId, attemptId);
  }
  const marked = await getOwnedAttempt(userId, attemptId);
  const marking = await markingSchemeFor(prisma, marked.mode);
  return {
    attempt: toAttemptSummary(marked),
    marking,
    breakdown: buildBreakdown(
      marked.answers.map((a) => ({
        selected: a.selectedOption,
        correct: a.question.correctAnswer,
        subjectId: a.question.subjectId,
        subject: a.question.subject.name,
        topicId: a.question.topicId,
        topic: a.question.topic.name,
      })),
      marking,
    ),
    answers: marked.answers.map(toReviewAnswer),
  };
}
