import { AnswerOption, AttemptStatus, type ExamAttempt } from "@prisma/client";
import { isAttemptExpired } from "./examUtils";

/** Exam mode labels shared by API messages and clients. */
export const MODE_LABEL: Record<"FULL_MOCK" | "QUICK_RUN" | "MISTAKE_VAULT", string> = {
  FULL_MOCK: "Full Mock Exam",
  QUICK_RUN: "Quick Commute Run",
  MISTAKE_VAULT: "Mistake Vault Retry",
};

/** Summary of an attempt — safe to expose at any time (no answers). */
export interface AttemptSummary {
  id: string;
  mode: ExamAttempt["mode"];
  status: AttemptStatus;
  startedAt: Date;
  endsAt: Date;
  submittedAt: Date | null;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  score: number;
  percentage: number;
  passed: boolean;
  /** True while IN_PROGRESS and past endsAt + grace — it is due for auto-submit. */
  expired: boolean;
}

export function toAttemptSummary(attempt: ExamAttempt, now: Date = new Date()): AttemptSummary {
  return {
    id: attempt.id,
    mode: attempt.mode,
    status: attempt.status,
    startedAt: attempt.startedAt,
    endsAt: attempt.endsAt,
    submittedAt: attempt.submittedAt,
    totalQuestions: attempt.totalQuestions,
    correctCount: attempt.correctCount,
    incorrectCount: attempt.incorrectCount,
    unansweredCount: attempt.unansweredCount,
    score: attempt.score,
    percentage: attempt.percentage,
    passed: attempt.passed,
    expired: isAttemptExpired(attempt, now),
  };
}

/**
 * A question as seen during an active exam. Fields are listed one by one so
 * `correctAnswer` and `explanation` can never leak into this payload.
 */
export interface ExamQuestion {
  id: string;
  position: number;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  subjectId: string;
  subject: string;
  topicId: string;
  topic: string;
  isPlaceholder: boolean;
  selectedOption: AnswerOption | null;
  isMarkedForReview: boolean;
}
