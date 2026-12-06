import { describe, expect, it } from "vitest";
import { forecastConsumption } from "../../src/lib/forecast/consumption";

describe("forecastConsumption", () => {
  it("matches hand-checked EMA, OLS slope, sample SD, and horizon forecast", () => {
    const usage = [10, 12, 14, 16, 18, 20, 22];
    const result = forecastConsumption(usage, { horizonDays: 7, alpha: 0.3 });
    expect(result.ema).toBeCloseTo(17.882362, 6);
    expect(result.slope).toBeCloseTo(2, 8);
    expect(result.standardDeviation).toBeCloseTo(Math.sqrt(112 / 6), 6);
    expect(result.forecastDailyUsage).toBeCloseTo(24.882362, 6);
  });

  it("clamps negative forecast to zero and handles empty or single-point input", () => {
    const declining = [10, 8, 6, 4, 2, 0, 0];
    expect(forecastConsumption(declining, { horizonDays: 20 }).forecastDailyUsage).toBe(0);
    expect(forecastConsumption([])).toEqual({
      ema: 0,
      slope: 0,
      standardDeviation: 0,
      forecastDailyUsage: 0,
    });
    expect(forecastConsumption([5])).toEqual({
      ema: 5,
      slope: 0,
      standardDeviation: 0,
      forecastDailyUsage: 5,
    });
  });
});
