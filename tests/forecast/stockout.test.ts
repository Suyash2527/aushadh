import { describe, expect, it } from "vitest";
import {
  approximateErf,
  assessStockout,
  classifyRisk,
  normalCdf,
} from "../../src/lib/forecast/stockout";

describe("normalCdf and classifyRisk", () => {
  it("computes erf and standard normal CDF accurately at known quantiles", () => {
    expect(approximateErf(0)).toBeCloseTo(0, 7);
    expect(normalCdf(0)).toBeCloseTo(0.5, 6);
    expect(normalCdf(1.64485)).toBeCloseTo(0.95, 4);
    expect(normalCdf(-1.64485)).toBeCloseTo(0.05, 4);
    expect(normalCdf(2.32635)).toBeCloseTo(0.99, 4);
  });

  it("classifies risk tiers at leadTime and 2x leadTime boundaries", () => {
    expect(classifyRisk(5, 5)).toBe("critical");
    expect(classifyRisk(5.1, 5)).toBe("warning");
    expect(classifyRisk(10, 5)).toBe("warning");
    expect(classifyRisk(10.1, 5)).toBe("ok");
  });
});

describe("assessStockout", () => {
  it("matches hand-checked probability 1 - Phi((stock - mu*L)/(sigma*sqrt(L)))", () => {
    const res = assessStockout({
      usableStock: 50,
      forecastDailyUsage: 10,
      standardDeviation: 5,
      leadTimeDays: 4,
    });
    expect(res.daysLeft).toBe(5);
    expect(res.risk).toBe("warning");
    // z = (50 - 40) / (5 * 2) = 1.0 -> 1 - Phi(1) = 0.158655...
    expect(res.stockoutProbability).toBeCloseTo(0.158655, 5);
  });

  it("handles zero usage, zero stock, zero spread, and zero lead time", () => {
    expect(
      assessStockout({
        usableStock: 50,
        forecastDailyUsage: 0,
        standardDeviation: 2,
        leadTimeDays: 5,
      }),
    ).toEqual({ daysLeft: null, hasNoStockoutRisk: true, stockoutProbability: 0, risk: "ok" });
    expect(
      assessStockout({
        usableStock: 0,
        forecastDailyUsage: 4,
        standardDeviation: 1,
        leadTimeDays: 5,
      }),
    ).toEqual({ daysLeft: 0, hasNoStockoutRisk: false, stockoutProbability: 1, risk: "critical" });
    expect(
      assessStockout({
        usableStock: 10,
        forecastDailyUsage: 3,
        standardDeviation: 0,
        leadTimeDays: 4,
      }),
    ).toEqual({
      daysLeft: 10 / 3,
      hasNoStockoutRisk: false,
      stockoutProbability: 1,
      risk: "critical",
    });
    expect(
      assessStockout({
        usableStock: 10,
        forecastDailyUsage: 2,
        standardDeviation: 1,
        leadTimeDays: 0,
      }),
    ).toEqual({ daysLeft: 5, hasNoStockoutRisk: false, stockoutProbability: 0, risk: "ok" });
  });
});
