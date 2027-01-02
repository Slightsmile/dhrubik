import { Prisma } from "@prisma/client";
import { ApiError } from "../lib/errors";
import { toAttemptSummary, type AttemptSummary } from "../lib/examTypes";
import { computeEndsAt, shuffle } from "../lib/examUtils";
import { pageOf, paginate } from "../lib/pagination";
import { prisma } from "../lib/prisma";
import { startOfDayInDhaka } from "./subscription";

/**
 * Spaced-repetition intervals in days, indexed by the stage an item is
 * entering: miss → stage 0 (due in 1 day), first correct review → stage 1
 * (3 days), second → stage 2 (7 days), third → MASTERED.
 */
const DUE_INTERVAL_DAYS = [1, 3, 7] as const;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The next review time for an item entering `stage`. Anchored to the current
 * Dhaka midnight (like the Free-plan daily limits) so a question missed at
 * 22:00 is due for the whole following day, not at 22:00 again.
 */
export function scheduleDueAt(stage: number, now: Date = new Date()): Date {
  const days = DUE_INTERVAL_DAYS[Math.min(Math.max(stage, 0), DUE_INTERVAL_DAYS.length - 1)];
  return new Date(startOfDayInDhaka(now).getTime() + days * DAY_MS);
}

/** One Mistake Vault entry with enough of the question to review it. */
export interface VaultItem {
  id: string;
  questionId: string;
  wrongCount: number;
  stage: number;
  status: "ACTIVE" | "MASTERED";
  lastAttemptedAt: Date;
  /** Reviewable from this moment onwards (server time). */
  dueAt: Date;
  /** True when ACTIVE and `dueAt` has passed — part of the "due today" queue. */
  due: boolean;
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

function toVaultItem(v: Prisma.MistakeVaultGetPayload<{ include: typeof itemInclude }>, now: Date = new Date()): VaultItem {
  const q = v.question;
  return {
    id: v.id,
    questionId: v.questionId,
    wrongCount: v.wrongCount,
    stage: v.stage,
    status: v.status,
    lastAttemptedAt: v.lastAttemptedAt,
    dueAt: v.dueAt,
    due: v.status === "ACTIVE" && v.dueAt.getTime() <= now.getTime(),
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

/**
 * Vault entries for a user, optionally filtered by status and/or the
 * "due today" queue (`due` forces ACTIVE + `dueAt <= now`), plus totals.
 */
export async function listVault(
  userId: string,
  status?: "ACTIVE" | "MASTERED",
  pagination?: { page: number; pageSize: number },
  due?: boolean,
) {
  const now = new Date();
  const where = { userId, ...(due ? { status: "ACTIVE" as const, dueAt: { lte: now } } : status ? { status } : {}) };
  const [items, filteredTotal, activeCount, masteredCount, dueCount, nextDue] = await Promise.all([
    prisma.mistakeVault.findMany({
      where,
      // Due items surface most-overdue first; everything else keeps the old order.
      orderBy: due ? [{ dueAt: "asc" }, { lastAttemptedAt: "desc" }] : [{ status: "asc" }, { lastAttemptedAt: "desc" }],
      include: itemInclude,
      ...(pagination && paginate(pagination.page, pagination.pageSize)),
    }),
    pagination ? prisma.mistakeVault.count({ where }) : Promise.resolve(0),
    prisma.mistakeVault.count({ where: { userId, status: "ACTIVE" } }),
    prisma.mistakeVault.count({ where: { userId, status: "MASTERED" } }),
    prisma.mistakeVault.count({ where: { userId, status: "ACTIVE", dueAt: { lte: now } } }),
    prisma.mistakeVault.findFirst({ where: { userId, status: "ACTIVE" }, orderBy: { dueAt: "asc" }, select: { dueAt: true } }),
  ]);
  const counts = {
    active: activeCount,
    mastered: masteredCount,
    total: activeCount + masteredCount,
    due: dueCount,
    /** Earliest next review among active items, or null when the vault is clear. */
    nextDueAt: nextDue ? nextDue.dueAt : null,
  };
  if (!pagination) return { items: items.map((v) => toVaultItem(v, now)), counts };
  const page = pageOf(items.map((v) => toVaultItem(v, now)), filteredTotal, pagination.page, pagination.pageSize);
  return { ...page, counts };
}

/** 45 seconds per question, at least 5 minutes. */
export function vaultDurationMinutes(questionCount: number): number {
  return Math.max(5, Math.ceil(questionCount * 0.75));
}

/**
 * Starts a focused practice quiz drawn from the user's due mistakes —
 * the spaced-repetition "due today" queue. Items only become due after
 * 1d → 3d → 7d of clean reviews (see `scheduleDueAt`); mastery is applied
 * on submit (see services/results.ts).
 */
export async function startVaultRetry(userId: string, count: number): Promise<AttemptSummary> {
  const now = new Date();
  const inProgress = await prisma.examAttempt.findFirst({
    where: { userId, mode: "MISTAKE_VAULT", status: "IN_PROGRESS", endsAt: { gt: now } },
  });
  if (inProgress) {
    throw new ApiError(409, "You already have a vault retry in progress", { attemptId: inProgress.id }, "ATTEMPT_IN_PROGRESS");
  }

  const [due, activeCount, nextDue] = await Promise.all([
    prisma.mistakeVault.findMany({
      where: { userId, status: "ACTIVE", dueAt: { lte: now }, question: { isActive: true } },
      select: { questionId: true },
    }),
    prisma.mistakeVault.count({ where: { userId, status: "ACTIVE" } }),
    prisma.mistakeVault.findFirst({ where: { userId, status: "ACTIVE" }, orderBy: { dueAt: "asc" }, select: { dueAt: true } }),
  ]);

  if (due.length === 0) {
    if (activeCount === 0) {
      throw new ApiError(400, "No active mistakes yet — every wrong or skipped exam question lands here.", undefined, "VAULT_EMPTY");
    }
    // Active items exist but the schedule has not released them yet.
    throw new ApiError(409, "Nothing is due for review yet", { nextDueAt: nextDue!.dueAt }, "VAULT_NOT_DUE");
  }

  const picked = shuffle(due.map((a) => a.questionId)).slice(0, count);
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

/**
 * Counts only — lets Free users see how many mistakes are waiting (paywall
 * preview), including how many are due for review today.
 */
export async function getVaultPreview(userId: string) {
  const now = new Date();
  const [active, mastered, due, nextDue] = await Promise.all([
    prisma.mistakeVault.count({ where: { userId, status: "ACTIVE" } }),
    prisma.mistakeVault.count({ where: { userId, status: "MASTERED" } }),
    prisma.mistakeVault.count({ where: { userId, status: "ACTIVE", dueAt: { lte: now } } }),
    prisma.mistakeVault.findFirst({ where: { userId, status: "ACTIVE" }, orderBy: { dueAt: "asc" }, select: { dueAt: true } }),
  ]);
  return { counts: { active, mastered, total: active + mastered, due, nextDueAt: nextDue ? nextDue.dueAt : null } };
}
