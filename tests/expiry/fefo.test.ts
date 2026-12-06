import { describe, expect, it } from "vitest";
import { simulateFefo } from "../../src/lib/expiry/fefo";

describe("simulateFefo", () => {
  it("consumes earliest-expiry batches day by day and tallies expired leftovers", () => {
    const result = simulateFefo(
      [
        { batchId: "B-LATE", qty: 10, expiryDate: "2026-12-11" },
        { batchId: "B-EARLY", qty: 10, expiryDate: "2026-12-04" },
      ],
      3,
      "2026-12-01",
    );
    expect(result.usableStock).toBe(19);
    expect(result.totalExpiringUnused).toBe(1);
    expect(result.batches).toEqual([
      {
        batchId: "B-EARLY",
        qty: 10,
        unitsUsed: 9,
        unitsExpiringUnused: 1,
        expiryDate: "2026-12-04",
        daysToExpiry: 3,
      },
      {
        batchId: "B-LATE",
        qty: 10,
        unitsUsed: 10,
        unitsExpiringUnused: 0,
        expiryDate: "2026-12-11",
        daysToExpiry: 10,
      },
    ]);
  });

  it("handles already expired batches and zero forecast usage", () => {
    const zeroUsage = simulateFefo(
      [
        { batchId: "OLD", qty: 5, expiryDate: "2026-12-01" },
        { batchId: "FRESH", qty: 8, expiryDate: "2026-12-20" },
      ],
      0,
      "2026-12-01",
    );
    expect(zeroUsage.usableStock).toBe(8);
    expect(zeroUsage.totalExpiringUnused).toBe(13);
    expect(zeroUsage.batches[0]?.unitsUsed).toBe(0);
    expect(zeroUsage.batches[0]?.unitsExpiringUnused).toBe(5);
  });
});
