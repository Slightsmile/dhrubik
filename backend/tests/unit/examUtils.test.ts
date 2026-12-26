import { describe, expect, it } from "vitest";
import { computeEndsAt, formatRemaining, isAttemptExpired, isAttemptOpen, shuffle, SUBMIT_GRACE_MS } from "../../src/lib/examUtils";

const startedAt = new Date("2026-12-26T10:00:00.000Z");
const open = (minutes: number) => ({ status: "IN_PROGRESS" as const, endsAt: computeEndsAt(startedAt, minutes) });

describe("timer", () => {
  it("computes endsAt = startedAt + duration in UTC", () => {
    expect(computeEndsAt(startedAt, 60).toISOString()).toBe("2026-12-26T11:00:00.000Z");
    expect(computeEndsAt(startedAt, 30).toISOString()).toBe("2026-12-26T10:30:00.000Z");
  });

  it("is open before endsAt", () => {
    expect(isAttemptOpen(open(60), new Date("2026-12-26T10:59:59.999Z"))).toBe(true);
  });

  it("stays open for the 3 second grace period", () => {
    expect(isAttemptOpen(open(60), new Date("2026-12-26T11:00:03.000Z"))).toBe(true);
  });

  it("closes after endsAt + 3s", () => {
    expect(isAttemptOpen(open(60), new Date("2026-12-26T11:00:03.001Z"))).toBe(false);
    expect(SUBMIT_GRACE_MS).toBe(3000);
  });

  it("is never open once submitted", () => {
    expect(isAttemptOpen({ status: "SUBMITTED", endsAt: new Date("2999-01-01T00:00:00Z") })).toBe(false);
  });

  it("flags an attempt as expired only when in progress and past the grace period", () => {
    const late = new Date("2026-12-26T11:10:00.000Z");
    expect(isAttemptExpired(open(60), late)).toBe(true);
    expect(isAttemptExpired(open(60), startedAt)).toBe(false);
    expect(isAttemptExpired({ status: "SUBMITTED", endsAt: startedAt }, late)).toBe(false);
  });

  it("formats the remaining time", () => {
    expect(formatRemaining(0)).toBe("00:00");
    expect(formatRemaining(-5000)).toBe("00:00");
    expect(formatRemaining(59_000)).toBe("00:59");
    expect(formatRemaining(60 * 60 * 1000 + 5_000)).toBe("1:00:05");
  });
});

describe("shuffle", () => {
  it("returns a permutation of the input", () => {
    const input = Array.from({ length: 1000 }, (_, i) => i);
    const out = shuffle(input);
    expect(out.length).toBe(input.length);
    expect([...out].sort((a, b) => a - b)).toEqual(input);
  });

  it("does not mutate the input", () => {
    const input = [1, 2, 3, 4, 5];
    const copy = [...input];
    shuffle(input);
    expect(input).toEqual(copy);
  });

  it("actually randomises large arrays", () => {
    const input = Array.from({ length: 50 }, (_, i) => i);
    const sameOrder = Array.from({ length: 20 }, () => shuffle(input)).filter((o) => o.every((v, i) => v === i)).length;
    // 50! orderings — the identity coming up even once is astronomically unlikely.
    expect(sameOrder).toBe(0);
  });

  it("handles empty and single-item lists", () => {
    expect(shuffle([])).toEqual([]);
    expect(shuffle(["a"])).toEqual(["a"]);
  });
});
