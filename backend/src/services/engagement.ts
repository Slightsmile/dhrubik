/**
 * Engagement: one deterministic question per Dhaka calendar day, and a study
 * streak counted in Dhaka days. Pure helpers are exported so the day maths is
 * unit-tested without a database.
 */
import { startOfDayInDhaka } from "./subscription";

const DAY_MS = 24 * 60 * 60 * 1000;
/** Bangladesh Standard Time is a fixed UTC+6 (no daylight saving). */
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

/**
 * YYYY-MM-DD for the Dhaka calendar day containing `now`.
 * `startOfDayInDhaka` returns the UTC instant of Dhaka midnight (e.g. 18:00Z),
 * so the +6h shift is added back before formatting to name the local day.
 */
export function dhakaDayKey(now: Date = new Date()): string {
  return new Date(startOfDayInDhaka(now).getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 10);
}

/** The Dhaka-midnight UTC instant for a given day key. */
export function dayStart(key: string): Date {
  return new Date(new Date(`${key}T00:00:00.000Z`).getTime() - DHAKA_OFFSET_MS);
}

/** Shift a day key by `delta` days. */
export function shiftDayKey(key: string, delta: number): string {
  return new Date(Date.parse(`${key}T00:00:00.000Z`) + delta * DAY_MS).toISOString().slice(0, 10);
}

/**
 * Deterministic index for a day, so every user sees the same question and the
 * choice is stable across restarts. Uses a simple FNV-1a hash of the day key.
 */
export function dailyQuestionIndex(dayKey: string, total: number): number {
  if (total <= 0) return 0;
  let hash = 0x811c9dc5;
  for (let i = 0; i < dayKey.length; i++) {
    hash ^= dayKey.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash % total;
}

/**
 * Length of the current streak ending today (or yesterday, if today has no
 * activity yet — a streak should not look broken before the user studies).
 */
export function streakFromDays(activeDays: Iterable<string>, today: string): number {
  const days = new Set(activeDays);
  let cursor = days.has(today) ? today : shiftDayKey(today, -1);
  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor = shiftDayKey(cursor, -1);
  }
  return streak;
}
