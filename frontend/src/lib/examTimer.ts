/**
 * Pure countdown math for the exam screen. The remaining time is always
 * derived from the server's own clock (endsAt − serverTime at load time, plus
 * locally measured elapsed time), never from the device clock — so refreshing
 * the page or changing the system time cannot extend an exam.
 */

export interface TimerAnchor {
  /** Server-reported remaining time at the moment the session was loaded (endsAt − serverTime). */
  baseRemainingMs: number;
  /** Local timestamp (ms) when the session response was received. */
  receivedAt: number;
}

/** Builds the anchor from a session payload and the local receipt time. */
export function timerAnchor(attempt: { endsAt: string; serverTime: string }, receivedAt: number): TimerAnchor {
  return {
    baseRemainingMs: new Date(attempt.endsAt).getTime() - new Date(attempt.serverTime).getTime(),
    receivedAt,
  };
}

/** Milliseconds left at local time `now`, clamped at 0. */
export function remainingTimeMs(anchor: TimerAnchor, now: number): number {
  return Math.max(0, anchor.baseRemainingMs - (now - anchor.receivedAt));
}

/** True once the countdown has reached 00:00 and the exam should auto-submit. */
export function isExpired(anchor: TimerAnchor, now: number): boolean {
  return remainingTimeMs(anchor, now) <= 0;
}
