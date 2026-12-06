import { describe, expect, it } from "vitest";
import { analyzeNetwork } from "../../src/lib/analysis/network";
import { createDefaultScenario } from "../../src/lib/data/scenario";
import { NetworkAnalysisSchema, NetworkSchema } from "../../src/lib/schemas";

describe("analyzeNetwork", () => {
  it("produces a schema-valid analysis with totals on the brief scenario", () => {
    const scenario = createDefaultScenario();
    const analysis = analyzeNetwork(scenario);
    expect(NetworkAnalysisSchema.safeParse(analysis).success).toBe(true);
    expect(analysis.rows).toHaveLength(9);
    expect(analysis.totals.criticalCount).toBeGreaterThanOrEqual(2);
    expect(analysis.totals.unitsAtRiskOfExpiry).toBeGreaterThan(0);
    expect(analysis.totals.unitsSavedByProposals).toBeGreaterThan(0);
    expect(analysis.totals.totalOrderCostInr).toBeGreaterThan(0);
  });

  it("reduces order cost when approved proposals are counted as inbound and supports budget deferral", () => {
    const scenario = createDefaultScenario();
    const baseline = analyzeNetwork(scenario);
    const approvedIds = baseline.proposals.map((p) => p.id);
    const withInbound = analyzeNetwork(scenario, { approvedProposalIds: approvedIds });
    expect(withInbound.totals.totalOrderCostInr).toBeLessThan(baseline.totals.totalOrderCostInr);

    const tightBudget = analyzeNetwork(scenario, { budgetInr: 100 });
    expect(tightBudget.orders.some((o) => o.status === "deferred")).toBe(true);
    expect(tightBudget.totals.totalDeferredCostInr).toBeGreaterThan(0);
  });

  it("handles empty networks and all-ok networks cleanly", () => {
    const empty = analyzeNetwork(
      NetworkSchema.parse({
        asOf: "2026-12-01",
        facilities: [],
        medicines: [],
        stock: [],
        routes: [],
      }),
    );
    expect(empty.rows).toEqual([]);
    expect(empty.totals).toEqual({
      criticalCount: 0,
      warningCount: 0,
      unitsAtRiskOfExpiry: 0,
      unitsSavedByProposals: 0,
      totalOrderCostInr: 0,
      totalDeferredCostInr: 0,
    });

    const allOk = analyzeNetwork(
      NetworkSchema.parse({
        asOf: "2026-12-01",
        facilities: [
          { id: "F1", name: "Hub", district: "D1", hasColdChain: true, kind: "hospital" },
        ],
        medicines: [
          {
            id: "M1",
            name: "Drug",
            form: "tab",
            unit: "strip",
            packSize: 10,
            leadTimeDays: 5,
            unitCostInr: 10,
            isColdChain: false,
            ven: "essential",
          },
        ],
        stock: [
          {
            facilityId: "F1",
            medicineId: "M1",
            batches: [{ batchId: "B1", qty: 500, expiryDate: "2028-01-01" }],
            dailyUsage: Array(7).fill(2),
          },
        ],
        routes: [],
      }),
    );
    expect(allOk.totals.criticalCount).toBe(0);
    expect(allOk.totals.warningCount).toBe(0);
    expect(allOk.proposals).toEqual([]);
  });
});
