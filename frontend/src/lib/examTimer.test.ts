import { describe, expect, it } from "vitest";
import { isExpired, remainingTimeMs, timerAnchor } from "./examTimer";

describe("exam timer math", () => {
  it("derives the base remaining time from endsAt − serverTime, ignoring the device clock", () => {
    const anchor = timerAnchor(
      { endsAt: "2027-01-01T11:00:00.000Z", serverTime: "2027-01-01T10:00:00.000Z" },
      1_000_000,
    );
    expect(anchor.baseRemainingMs).toBe(60 * 60 * 1000);
    expect(anchor.receivedAt).toBe(1_000_000);
  });

  it("counts down from the moment the payload arrived", () => {
    const anchor = { baseRemainingMs: 60 * 60 * 1000, receivedAt: 5_000 };
    expect(remainingTimeMs(anchor, 5_000)).toBe(60 * 60 * 1000);
    expect(remainingTimeMs(anchor, 5_000 + 30 * 60 * 1000)).toBe(30 * 60 * 1000);
    expect(remainingTimeMs(anchor, 5_000 + 59 * 60 * 1000)).toBe(60 * 1000);
  });

  it("clamps at zero and reports expiry exactly at 00:00", () => {
    const anchor = { baseRemainingMs: 10_000, receivedAt: 0 };
    expect(remainingTimeMs(anchor, 9_999)).toBe(1);
    expect(remainingTimeMs(anchor, 10_000)).toBe(0);
    expect(remainingTimeMs(anchor, 999_999)).toBe(0);
    expect(isExpired(anchor, 9_999)).toBe(false);
    expect(isExpired(anchor, 10_000)).toBe(true);
    expect(isExpired(anchor, 999_999)).toBe(true);
  });

  it("a refresh produces the same remaining time as long as the server clock is unchanged", () => {
    // Session loaded at t0: 30 minutes left on the server's clock.
    const before = timerAnchor({ endsAt: "2027-01-01T10:30:00.000Z", serverTime: "2027-01-01T10:00:00.000Z" }, 1000);
    // 10 minutes later the page is refreshed; the server reports 20 minutes left
    // and the client's own (arbitrarily wrong) clock does not change the result.
    const after = timerAnchor({ endsAt: "2027-01-01T10:30:00.000Z", serverTime: "2027-01-01T10:10:00.000Z" }, 9_999_999);
    expect(remainingTimeMs(before, 1000 + 10 * 60 * 1000)).toBe(20 * 60 * 1000);
    expect(remainingTimeMs(after, 9_999_999)).toBe(20 * 60 * 1000);
  });
});
