import { describe, expect, it } from "vitest";
import { dailyQuestionIndex, dhakaDayKey, shiftDayKey, streakFromDays } from "../../src/services/engagement";

describe("engagement day maths", () => {
  it("keys the Dhaka calendar day, not UTC", () => {
    // 2027-01-02T20:00Z is already 2027-01-03 in Dhaka (UTC+6).
    expect(dhakaDayKey(new Date("2027-01-02T20:00:00.000Z"))).toBe("2027-01-03");
    // 2027-01-02T17:59Z is still 2027-01-02 in Dhaka.
    expect(dhakaDayKey(new Date("2027-01-02T17:59:00.000Z"))).toBe("2027-01-02");
  });

  it("shifts day keys across month and year boundaries", () => {
    expect(shiftDayKey("2027-01-01", -1)).toBe("2026-12-31");
    expect(shiftDayKey("2027-02-28", 1)).toBe("2027-03-01");
    expect(shiftDayKey("2027-03-01", -1)).toBe("2027-02-28");
  });

  it("picks a deterministic question index in range", () => {
    const total = 100;
    const first = dailyQuestionIndex("2027-01-02", total);
    expect(first).toBe(dailyQuestionIndex("2027-01-02", total)); // stable
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThan(total);

    // Different days spread across the bank rather than repeating a slot.
    const picks = new Set(
      Array.from({ length: 30 }, (_, i) => dailyQuestionIndex(shiftDayKey("2027-01-01", i), total)),
    );
    expect(picks.size).toBeGreaterThan(10);
    expect(dailyQuestionIndex("2027-01-02", 0)).toBe(0);
  });

  it("counts a streak through today or from yesterday, and stops at a gap", () => {
    const today = "2027-01-10";
    expect(streakFromDays(["2027-01-10", "2027-01-09", "2027-01-08"], today)).toBe(3);
    // No activity today yet — yesterday's streak still counts.
    expect(streakFromDays(["2027-01-09", "2027-01-08"], today)).toBe(2);
    // A missed day breaks it.
    expect(streakFromDays(["2027-01-10", "2027-01-08"], today)).toBe(1);
    // Nothing at all.
    expect(streakFromDays([], today)).toBe(0);
    // Only an old streak is gone.
    expect(streakFromDays(["2027-01-01"], today)).toBe(0);
  });
});
