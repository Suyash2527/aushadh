import { describe, expect, it } from "vitest";
import { simulateFefo } from "../../src/lib/expiry/fefo";
import { forecastConsumption } from "../../src/lib/forecast/consumption";
import { assessStockout } from "../../src/lib/forecast/stockout";
import { createDefaultScenario } from "../../src/lib/data/scenario";
import { matchRedistribution } from "../../src/lib/redistribution/match";

describe("default scenario brief assertions", () => {
  it("contains Facilities A, B, C and Medicines X, Y, Z with exact stock totals", () => {
    const network = createDefaultScenario();
    expect(network.facilities.map((f) => f.id)).toEqual(["FAC_A", "FAC_B", "FAC_C"]);
    expect(network.medicines.map((m) => m.id)).toEqual(["MED_X", "MED_Y", "MED_Z"]);

    const sumQty = (fac: string, med: string) =>
      network.stock
        .find((r) => r.facilityId === fac && r.medicineId === med)
        ?.batches.reduce((total, b) => total + b.qty, 0);

    expect([sumQty("FAC_A", "MED_X"), sumQty("FAC_A", "MED_Y"), sumQty("FAC_A", "MED_Z")]).toEqual([
      5, 80, 20,
    ]);
    expect([sumQty("FAC_B", "MED_X"), sumQty("FAC_B", "MED_Y"), sumQty("FAC_B", "MED_Z")]).toEqual([
      100, 10, 15,
    ]);
    expect([sumQty("FAC_C", "MED_X"), sumQty("FAC_C", "MED_Y"), sumQty("FAC_C", "MED_Z")]).toEqual([
      20, 15, 120,
    ]);
  });

  it("ensures A runs out of X in ~4 days, B has surplus X, and part of B's X expires", () => {
    const network = createDefaultScenario();
    const medX = network.medicines.find((m) => m.id === "MED_X");
    const recA = network.stock.find((r) => r.facilityId === "FAC_A" && r.medicineId === "MED_X");
    const recB = network.stock.find((r) => r.facilityId === "FAC_B" && r.medicineId === "MED_X");
    expect(medX).toBeDefined();
    expect(recA).toBeDefined();
    expect(recB).toBeDefined();
    if (!medX || !recA || !recB) return;

    const forecastA = forecastConsumption(recA.dailyUsage);
    const fefoA = simulateFefo(recA.batches, forecastA.forecastDailyUsage, network.asOf);
    const stockoutA = assessStockout({
      usableStock: fefoA.usableStock,
      forecastDailyUsage: forecastA.forecastDailyUsage,
      standardDeviation: forecastA.standardDeviation,
      leadTimeDays: medX.leadTimeDays,
    });
    expect(stockoutA.daysLeft).toBeGreaterThan(3.5);
    expect(stockoutA.daysLeft).toBeLessThan(4.5);
    expect(stockoutA.risk).toBe("critical");

    const forecastB = forecastConsumption(recB.dailyUsage);
    const fefoB = simulateFefo(recB.batches, forecastB.forecastDailyUsage, network.asOf);
    const floorB = forecastB.forecastDailyUsage * (medX.leadTimeDays + 7);
    expect(fefoB.usableStock).toBeGreaterThan(floorB);
    expect(fefoB.totalExpiringUnused).toBeGreaterThan(0);
  });
});

describe("default scenario cold-chain constraint", () => {
  it("enforces cold-chain constraint on non-cold-chain route for medicine Y", () => {
    const network = createDefaultScenario();
    const proposals = matchRedistribution(network);
    const coldChainYFromAToC = proposals.filter(
      (p) => p.medicineId === "MED_Y" && p.fromId === "FAC_A" && p.toId === "FAC_C",
    );
    expect(coldChainYFromAToC).toHaveLength(0);
    const coldChainYFromAToB = proposals.filter(
      (p) => p.medicineId === "MED_Y" && p.fromId === "FAC_A" && p.toId === "FAC_B",
    );
    expect(coldChainYFromAToB.length).toBeGreaterThan(0);
  });
});
