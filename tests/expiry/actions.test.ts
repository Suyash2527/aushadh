import { describe, expect, it } from "vitest";
import { suggestExpiryActions } from "../../src/lib/expiry/actions";
import { type Network, NetworkSchema } from "../../src/lib/schemas";

function buildExpiryNetwork(destUsage: number, localUsage: number): Network {
  return NetworkSchema.parse({
    asOf: "2026-12-01",
    facilities: [
      { id: "F1", name: "Hub", district: "D1", hasColdChain: true, kind: "hospital" },
      { id: "F2", name: "Spoke", district: "D1", hasColdChain: true, kind: "phc" },
    ],
    medicines: [
      {
        id: "M1",
        name: "Drug",
        form: "tablet",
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
        batches: [
          { batchId: "EXPIRED", qty: 5, expiryDate: "2026-11-30" },
          { batchId: "SOON", qty: 50, expiryDate: "2026-12-11" },
        ],
        dailyUsage: Array(7).fill(localUsage),
      },
      { facilityId: "F2", medicineId: "M1", batches: [], dailyUsage: Array(7).fill(destUsage) },
    ],
    routes: [
      {
        fromId: "F1",
        toId: "F2",
        transitHours: 6,
        distanceKm: 30,
        capacityUnits: 50,
        hasColdChain: true,
        costInr: 200,
      },
    ],
  });
}

describe("suggestExpiryActions", () => {
  it("suggests transfer when a valid destination can absorb expiring stock", () => {
    const actions = suggestExpiryActions(buildExpiryNetwork(3, 1), "F1", "M1");
    expect(actions.find((a) => a.batchId === "EXPIRED")?.action).toBe("return_to_supplier");
    const transfer = actions.find((a) => a.batchId === "SOON");
    expect(transfer?.action).toBe("transfer");
    expect(transfer?.targetFacilityId).toBe("F2");
    expect(transfer?.reasonCode).toBe("TRANSFER_SURPLUS_TO_DEMAND");
  });

  it("suggests use_first when local usage exists without transfer target, else return_to_supplier", () => {
    const useFirst = suggestExpiryActions(buildExpiryNetwork(0, 2), "F1", "M1");
    expect(useFirst.find((a) => a.batchId === "SOON")?.action).toBe("use_first");

    const noDemand = suggestExpiryActions(buildExpiryNetwork(0, 0), "F1", "M1");
    expect(noDemand.find((a) => a.batchId === "SOON")?.action).toBe("return_to_supplier");
    expect(suggestExpiryActions(buildExpiryNetwork(0, 0), "UNKNOWN", "M1")).toEqual([]);
  });
});
