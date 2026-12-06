import { describe, expect, it } from "vitest";
import { computeReorder, roundUpToPackSize } from "../../src/lib/procurement/reorder";

describe("computeReorder", () => {
  it("matches hand-checked safety stock, reorder point, orderUpTo, pack rounding, and orderBy", () => {
    const rec = computeReorder({
      facilityId: "FAC_A",
      medicineId: "MED_X",
      asOf: "2026-12-01",
      forecastDailyUsage: 10,
      standardDeviation: 4,
      leadTimeDays: 9,
      packSize: 25,
      unitCostInr: 20,
      ven: "vital",
      risk: "warning",
      usableStock: 100,
      daysLeft: 10,
      approvedInboundTransfers: 20,
      unitsExpiringBeforeArrival: 5,
    });
    expect(rec.safetyStock).toBeCloseTo(27.96, 6);
    expect(rec.reorderPoint).toBeCloseTo(117.96, 6);
    expect(rec.orderUpTo).toBeCloseTo(257.96, 6);
    expect(rec.orderQty).toBe(150);
    expect(rec.estimatedCostInr).toBe(3000);
    expect(rec.orderBy).toBe("2026-12-02");
  });

  it("returns zero orderQty when position exceeds target and null orderBy for zero usage", () => {
    expect(roundUpToPackSize(0, 10)).toBe(0);
    const rec = computeReorder({
      facilityId: "FAC_B",
      medicineId: "MED_Y",
      asOf: "2026-12-01",
      forecastDailyUsage: 0,
      standardDeviation: 0,
      leadTimeDays: 5,
      packSize: 10,
      unitCostInr: 100,
      ven: "non_essential",
      risk: "ok",
      usableStock: 50,
      daysLeft: Infinity,
    });
    expect(rec.orderQty).toBe(0);
    expect(rec.orderBy).toBeNull();
  });
});
