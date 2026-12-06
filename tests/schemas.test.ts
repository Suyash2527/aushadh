import { describe, expect, it } from "vitest";
import {
  ABRAMOWITZ_STEGUN_ERF,
  FORECAST_EMA_ALPHA,
  REVIEW_PERIOD_DAYS,
  SAFETY_BUFFER_DAYS,
  TRANSIT_SAFETY_HOURS,
  VEN_PRIORITY,
  Z_SCORE_BY_VEN,
} from "../src/lib/constants";
import { NetworkSchema, StockRecordSchema } from "../src/lib/schemas";

describe("constants and schemas", () => {
  it("exposes expected domain constants", () => {
    expect(FORECAST_EMA_ALPHA).toBe(0.3);
    expect(SAFETY_BUFFER_DAYS).toBe(7);
    expect(REVIEW_PERIOD_DAYS).toBe(14);
    expect(TRANSIT_SAFETY_HOURS).toBe(24);
    expect(Z_SCORE_BY_VEN).toEqual({ vital: 2.33, essential: 1.65, non_essential: 1.28 });
    expect(VEN_PRIORITY.vital).toBeLessThan(VEN_PRIORITY.essential);
    expect(ABRAMOWITZ_STEGUN_ERF.p).toBeCloseTo(0.3275911, 7);
  });

  it("rejects stock records with fewer than 7 usage days or negative qty", () => {
    const tooShort = StockRecordSchema.safeParse({
      facilityId: "FAC_A",
      medicineId: "MED_X",
      batches: [{ batchId: "B1", qty: 5, expiryDate: "2027-01-01" }],
      dailyUsage: [1, 2, 3, 4, 5, 6],
    });
    expect(tooShort.success).toBe(false);

    const negativeQty = StockRecordSchema.safeParse({
      facilityId: "FAC_A",
      medicineId: "MED_X",
      batches: [{ batchId: "B1", qty: -1, expiryDate: "2027-01-01" }],
      dailyUsage: [1, 1, 1, 1, 1, 1, 1],
    });
    expect(negativeQty.success).toBe(false);
  });

  it("rejects networks exceeding 50 facilities or invalid calendar dates", () => {
    const facilities = Array.from({ length: 51 }, (_, idx) => ({
      id: `F${idx}`,
      name: `Facility ${idx}`,
      district: "D1",
      hasColdChain: true,
      kind: "phc" as const,
    }));
    const result = NetworkSchema.safeParse({
      asOf: "2026-02-30",
      facilities,
      medicines: [],
      stock: [],
      routes: [],
    });
    expect(result.success).toBe(false);
  });
});
