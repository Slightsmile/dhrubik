import { describe, expect, it } from "vitest";
import { parseDuration } from "../../src/lib/auth";
import { startOfDayInDhaka } from "../../src/services/subscription";

describe("startOfDayInDhaka (BST is a fixed UTC+6)", () => {
  it("maps a noon BST time to 18:00 UTC of the previous day", () => {
    expect(startOfDayInDhaka(new Date("2026-12-26T06:00:00Z")).toISOString()).toBe("2026-12-25T18:00:00.000Z");
  });

  it("treats 17:59 UTC as the previous day and 18:00 UTC as a new day", () => {
    const before = startOfDayInDhaka(new Date("2026-12-26T17:59:59Z"));
    const after = startOfDayInDhaka(new Date("2026-12-26T18:00:00Z"));
    expect(before.toISOString()).toBe("2026-12-25T18:00:00.000Z");
    expect(after.toISOString()).toBe("2026-12-26T18:00:00.000Z");
  });

  it("always lands on a UTC 18:00 boundary", () => {
    for (const iso of ["2026-01-01T00:00:00Z", "2026-06-15T23:30:00Z", "2027-03-09T12:45:00Z"]) {
      expect(startOfDayInDhaka(new Date(iso)).getUTCHours()).toBe(18);
    }
  });
});

describe("parseDuration", () => {
  it("converts s / m / h / d", () => {
    expect(parseDuration("30s")).toBe(30_000);
    expect(parseDuration("15m")).toBe(900_000);
    expect(parseDuration("12h")).toBe(43_200_000);
    expect(parseDuration("7d")).toBe(604_800_000);
  });

  it("rejects anything else", () => {
    for (const bad of ["", "7", "days", "7x", "-3d"]) {
      expect(() => parseDuration(bad)).toThrow(/Invalid JWT_EXPIRES_IN/);
    }
  });
});
