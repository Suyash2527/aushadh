import { describe, expect, it } from "vitest";
import { matchRedistribution } from "../../src/lib/redistribution/match";
import { type Network, NetworkSchema } from "../../src/lib/schemas";

function makeMultiDonorNetwork(): Network {
  return NetworkSchema.parse({
    asOf: "2026-12-01",
    facilities: [
      { id: "REC", name: "Receiver", district: "D1", hasColdChain: true, kind: "phc" },
      {
        id: "DON_CHEAP",
        name: "Cheap Donor",
        district: "D1",
        hasColdChain: true,
        kind: "hospital",
      },
      {
        id: "DON_EXPENSIVE",
        name: "Expensive Donor",
        district: "D2",
        hasColdChain: true,
        kind: "chc",
      },
    ],
    medicines: [
      {
        id: "M1",
        name: "Paracetamol",
        form: "tablet",
        unit: "strip",
        packSize: 10,
        leadTimeDays: 3,
        unitCostInr: 10,
        isColdChain: false,
        ven: "essential",
      },
    ],
    stock: [
      {
        facilityId: "REC",
        medicineId: "M1",
        batches: [{ batchId: "R1", qty: 4, expiryDate: "2027-06-01" }],
        dailyUsage: Array(7).fill(3),
      },
      {
        facilityId: "DON_CHEAP",
        medicineId: "M1",
        batches: [{ batchId: "DC1", qty: 35, expiryDate: "2027-06-01" }],
        dailyUsage: Array(7).fill(2),
      },
      {
        facilityId: "DON_EXPENSIVE",
        medicineId: "M1",
        batches: [{ batchId: "DE1", qty: 45, expiryDate: "2027-06-01" }],
        dailyUsage: Array(7).fill(2),
      },
    ],
    routes: [
      {
        fromId: "DON_CHEAP",
        toId: "REC",
        transitHours: 4,
        distanceKm: 25,
        capacityUnits: 50,
        hasColdChain: true,
        costInr: 100,
      },
      {
        fromId: "DON_EXPENSIVE",
        toId: "REC",
        transitHours: 6,
        distanceKm: 50,
        capacityUnits: 50,
        hasColdChain: true,
        costInr: 300,
      },
    ],
  });
}

describe("matchRedistribution", () => {
  it("fills receiver need from multiple donors cheapest route first without breaching donor floor", () => {
    // REC rate = 3, floor = 3 * 10 = 30, stock = 4 -> need = 26.
    // Donors rate = 2, floor = 2 * 10 = 20. DON_CHEAP surplus = 15, DON_EXPENSIVE surplus = 25.
    const proposals = matchRedistribution(makeMultiDonorNetwork());
    expect(proposals).toHaveLength(2);
    expect(proposals[0]).toMatchObject({ fromId: "DON_CHEAP", toId: "REC", qty: 15, costInr: 100 });
    expect(proposals[1]).toMatchObject({
      fromId: "DON_EXPENSIVE",
      toId: "REC",
      qty: 11,
      costInr: 300,
    });
    expect(proposals[0]?.donorDaysAfter).toBeGreaterThanOrEqual(10);
    expect(proposals[1]?.donorDaysAfter).toBeGreaterThanOrEqual(10);
  });

  it("prefers expiring donor batches and records unitsSavedFromExpiry", () => {
    const net = makeMultiDonorNetwork();
    const cheap = net.stock.find((s) => s.facilityId === "DON_CHEAP");
    if (cheap) {
      cheap.batches = [
        { batchId: "LONG", qty: 20, expiryDate: "2027-06-01" },
        { batchId: "SOON", qty: 30, expiryDate: "2026-12-11" },
      ];
    }
    const proposals = matchRedistribution(net);
    expect(proposals[0]?.batchId).toBe("SOON");
    expect(proposals[0]?.unitsSavedFromExpiry).toBeGreaterThan(0);
  });
});
