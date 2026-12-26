import { randomInt } from "node:crypto";
import type { AttemptStatus } from "@prisma/client";

/** Answers may still be saved for this long after `endsAt` (clock skew, in-flight requests). */
export const SUBMIT_GRACE_MS = 3_000;

/** endsAt is always computed server-side in UTC: now + duration. */
export function computeEndsAt(startedAt: Date, durationMinutes: number): Date {
  return new Date(startedAt.getTime() + durationMinutes * 60 * 1000);
}

export function isAttemptOpen(
  attempt: { status: AttemptStatus; endsAt: Date },
  now: Date = new Date(),
  graceMs: number = SUBMIT_GRACE_MS,
): boolean {
  return attempt.status === "IN_PROGRESS" && now.getTime() <= attempt.endsAt.getTime() + graceMs;
}

export function isAttemptExpired(attempt: { status: AttemptStatus; endsAt: Date }, now: Date = new Date()): boolean {
  return attempt.status === "IN_PROGRESS" && now.getTime() > attempt.endsAt.getTime() + SUBMIT_GRACE_MS;
}

/** Fisher–Yates with a CSPRNG — used to draw exam questions. */
export function shuffle<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** mm:ss (or h:mm:ss past an hour) for countdown display. */
export function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
