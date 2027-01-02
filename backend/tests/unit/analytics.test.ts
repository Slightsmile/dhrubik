import { describe, expect, it } from "vitest";
import { predictedBand } from "../../src/services/analytics";

describe("predictedBand", () => {
  it("returns null until there are enough attempts and answered questions", () => {
    expect(predictedBand(2, 100, [60, 70])).toBeNull();
    expect(predictedBand(3, 20, [60, 70, 65])).toBeNull();
    expect(predictedBand(3, 30, [60, 70, 65])).not.toBeNull();
  });

  it("bands around the mean by one standard deviation, clamped to 0–100", () => {
    // mean 90, population sd ≈ 1.63 → low 90−1.63=88.4→88, high 90+1.63=91.6→92.
    const band = predictedBand(3, 30, [90, 92, 88]);
    expect(band?.low).toBe(88);
    expect(band?.high).toBe(92);

    const edge = predictedBand(3, 30, [100, 100, 100]);
    expect(edge).toMatchObject({ low: 100, high: 100 });

    // Widely spread scores widen the band but stay within 0–100.
    const wide = predictedBand(3, 30, [100, 0, 50]); // mean 50, sd ≈ 40.8
    expect(wide?.low).toBe(9);
    expect(wide?.high).toBe(91);
  });

  it("carries an honest disclaimer", () => {
    const band = predictedBand(4, 40, [60, 70, 65, 75]);
    expect(band?.note).toContain("not a guarantee");
  });
});