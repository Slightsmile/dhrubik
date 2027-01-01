import { Prisma } from "@prisma/client";
import { ApiError } from "../lib/errors";
import { toAttemptSummary, type AttemptSummary } from "../lib/examTypes";
import { computeEndsAt, shuffle } from "../lib/examUtils";
import { pageOf, paginate } from "../lib/pagination";
import { prisma } from "../lib/prisma";

/** One Mistake Vault entry with enough of the question to review it. */
export interface VaultItem {
  id: string;
  questionId: string;
  wrongCount: number;
  status: "ACTIVE" | "MASTERED";
  lastAttemptedAt: Date;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctAnswer: string;
  explanation: string;
  isPlaceholder: boolean;
  subject: string;
  topic: string;
}

const itemInclude = {
  question: { include: { subject: { select: { name: true } }, topic: { select: { name: true } } } },
} as const;

function toVaultItem(v: Prisma.MistakeVaultGetPayload<{ include: typeof itemInclude }>): VaultItem {
  const q = v.question;
  return {
    id: v.id,
    questionId: v.questionId,
    wrongCount: v.wrongCount,
    status: v.status,
    lastAttemptedAt: v.lastAttemptedAt,
    question: q.question,
    optionA: q.optionA,
    optionB: q.optionB,
    optionC: q.optionC,
    optionD: q.optionD,
    correctAnswer: q.correctAnswer,
    explanation: q.explanation,
    isPlaceholder: q.isPlaceholder,
    subject: q.subject.name,
    topic: q.topic.name,
  };
}

/** Vault entries for a user, optionally filtered by status, plus totals. */
export async function listVault(userId: string, status?: "ACTIVE" | "MASTERED", pagination?: { page: number; pageSize: number }) {
  const where = { userId, ...(status && { status }) };
  const [items, filteredTotal, activeCount, masteredCount] = await Promise.all([
    prisma.mistakeVault.findMany({
      where,
      orderBy: [{ status: "asc" }, { lastAttemptedAt: "desc" }],
      include: itemInclude,
      ...(pagination && paginate(pagination.page, pagination.pageSize)),
    }),
    pagination ? prisma.mistakeVault.count({ where }) : Promise.resolve(0),
    prisma.mistakeVault.count({ where: { userId, status: "ACTIVE" } }),
    prisma.mistakeVault.count({ where: { userId, status: "MASTERED" } }),
  ]);
  const counts = { active: activeCount, mastered: masteredCount, total: activeCount + masteredCount };
  if (!pagination) return { items: items.map(toVaultItem), counts };
  const page = pageOf(items.map(toVaultItem), filteredTotal, pagination.page, pagination.pageSize);
  return { ...page, counts };
}

/** 45 seconds per question, at least 5 minutes. */
export function vaultDurationMinutes(questionCount: number): number {
  return Math.max(5, Math.ceil(questionCount * 0.75));
}

/**
 * Starts a focused practice quiz drawn from the user's ACTIVE mistakes.
 * Mastery is applied on submit (see services/results.ts).
 */
export async function startVaultRetry(userId: string, count: number): Promise<AttemptSummary> {
  const inProgress = await prisma.examAttempt.findFirst({
    where: { userId, mode: "MISTAKE_VAULT", status: "IN_PROGRESS", endsAt: { gt: new Date() } },
  });
  if (inProgress) {
    throw new ApiError(409, "You already have a vault retry in progress", { attemptId: inProgress.id }, "ATTEMPT_IN_PROGRESS");
  }

  const active = await prisma.mistakeVault.findMany({
    where: { userId, status: "ACTIVE", question: { isActive: true } },
    select: { questionId: true },
  });
  if (active.length === 0) {
    throw new ApiError(400, "No active mistakes yet — every wrong or skipped exam question lands here.", undefined, "VAULT_EMPTY");
  }

  const picked = shuffle(active.map((a) => a.questionId)).slice(0, count);
  const now = new Date();
  const minutes = vaultDurationMinutes(picked.length);
  const attempt = await prisma.examAttempt.create({
    data: {
      userId,
      mode: "MISTAKE_VAULT",
      status: "IN_PROGRESS",
      startedAt: now,
      begunAt: now,
      endsAt: computeEndsAt(now, minutes),
      totalQuestions: picked.length,
      answers: { create: picked.map((questionId, position) => ({ questionId, position })) },
    },
  });
  return toAttemptSummary(attempt, now);
}

/** Counts only — lets Free users see how many mistakes are waiting (paywall preview). */
export async function getVaultPreview(userId: string) {
  const [active, mastered] = await Promise.all([
    prisma.mistakeVault.count({ where: { userId, status: "ACTIVE" } }),
    prisma.mistakeVault.count({ where: { userId, status: "MASTERED" } }),
  ]);
  return { counts: { active, mastered, total: active + mastered } };
}
