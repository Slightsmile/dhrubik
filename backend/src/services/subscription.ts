import { ExamMode, type Subscription } from "@prisma/client";
import { prisma } from "../lib/prisma";

export interface PlanState {
  plan: "FREE" | "PRO";
  isActivePro: boolean;
  subscription: Subscription | null;
}

const PRO_DAYS = 30;

export const PRO_DURATION_MS = PRO_DAYS * 24 * 60 * 60 * 1000;

/**
 * Resolve the user's effective plan. A subscription is PRO while its status is
 * ACTIVE and expiryDate is in the future; expired rows are lazily flipped to
 * EXPIRED so the rest of the app can trust `status`.
 */
export async function getPlanState(userId: string): Promise<PlanState> {
  const sub = await prisma.subscription.findUnique({ where: { userId } });
  if (!sub) return { plan: "FREE", isActivePro: false, subscription: null };

  const inDate = sub.expiryDate.getTime() > Date.now();
  if (!inDate && sub.status === "ACTIVE") {
    const expired = await prisma.subscription.update({ where: { id: sub.id }, data: { status: "EXPIRED" } });
    return { plan: "FREE", isActivePro: false, subscription: expired };
  }
  return { plan: inDate ? "PRO" : "FREE", isActivePro: inDate, subscription: sub };
}

/** Start of the current calendar day in Bangladesh (BST, fixed UTC+6). */
export function startOfDayInDhaka(now: Date = new Date()): Date {
  const shift = 6 * 60 * 60 * 1000;
  const local = new Date(now.getTime() + shift);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - shift);
}

/** Exams a user has started today, per mode, for the Free-plan daily limit. */
export async function countTodayAttempts(
  userId: string,
  now: Date = new Date(),
): Promise<Record<ExamMode, number>> {
  const since = startOfDayInDhaka(now);
  const grouped = await prisma.examAttempt.groupBy({
    by: ["mode"],
    where: { userId, startedAt: { gte: since } },
    _count: { _all: true },
  });
  const counts: Record<ExamMode, number> = { FULL_MOCK: 0, QUICK_RUN: 0, MISTAKE_VAULT: 0 };
  for (const g of grouped) counts[g.mode] = g._count._all;
  return counts;
}

export function subscriptionExpiry(from: Date = new Date()): Date {
  return new Date(from.getTime() + PRO_DURATION_MS);
}
