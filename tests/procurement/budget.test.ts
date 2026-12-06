import { describe, expect, it } from "vitest";
import { allocateBudget } from "../../src/lib/procurement/budget";
import type { ReorderRecommendation } from "../../src/lib/procurement/reorder";

function makeOrder(
  overrides: Partial<ReorderRecommendation> &
    Pick<ReorderRecommendation, "medicineId" | "ven" | "risk" | "estimatedCostInr">,
): ReorderRecommendation {
  return {
    facilityId: "FAC_A",
    daysLeft: 4,
    hasNoStockoutRisk: false,
    safetyStock: 10,
    reorderPoint: 30,
    orderUpTo: 60,
    orderQty: 10,
    orderBy: "2026-12-01",
    ...overrides,
  };
}

describe("allocateBudget", () => {
  it("prioritizes VEN then risk and defers remaining orders with shortfall", () => {
    const orders = [
      makeOrder({
        medicineId: "NON_ESS",
        ven: "non_essential",
        risk: "critical",
        estimatedCostInr: 500,
      }),
      makeOrder({
        medicineId: "ESS_CRIT",
        ven: "essential",
        risk: "critical",
        estimatedCostInr: 400,
      }),
      makeOrder({
        medicineId: "VIT_WARN",
        ven: "vital",
        risk: "warning",
        estimatedCostInr: 300,
        daysLeft: 9,
      }),
      makeOrder({
        medicineId: "VIT_CRIT",
        ven: "vital",
        risk: "critical",
        estimatedCostInr: 600,
        daysLeft: 2,
      }),
    ];

    const result = allocateBudget(orders, 1000);
    expect(result.orders.map((o) => [o.medicineId, o.status, o.shortfallInr])).toEqual([
      ["VIT_CRIT", "funded", 0],
      ["VIT_WARN", "funded", 0],
      ["ESS_CRIT", "deferred", 300],
      ["NON_ESS", "deferred", 400],
    ]);
    expect(result.totalFundedInr).toBe(900);
    expect(result.remainingBudgetInr).toBe(100);
    expect(result.totalShortfallInr).toBe(800);
  });
});
