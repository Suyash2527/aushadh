import { type Network, NetworkSchema } from "../schemas";

/** Build a deterministic 30-day usage series with periodic mild demand spikes. */
function makeDailyUsage(base: number, spikeEvery: number, spikeDelta: number): number[] {
  return Array.from({ length: 30 }, (_, day) =>
    day % spikeEvery === spikeEvery - 1 ? base + spikeDelta : base,
  );
}

/** Return the default three-facility, three-medicine reference scenario. */
export function createDefaultScenario(): Network {
  return NetworkSchema.parse({
    asOf: "2026-12-01",
    facilities: [
      { id: "FAC_A", name: "District Hospital A", district: "North", hasColdChain: true, kind: "hospital" },
      { id: "FAC_B", name: "CHC B", district: "Central", hasColdChain: true, kind: "chc" },
      { id: "FAC_C", name: "PHC C", district: "South", hasColdChain: true, kind: "phc" },
    ],
    medicines: [
      { id: "MED_X", name: "Amoxicillin 500mg", form: "tablet", unit: "strip", packSize: 10, leadTimeDays: 7, unitCostInr: 45, isColdChain: false, ven: "vital" },
      { id: "MED_Y", name: "Insulin Glargine", form: "vial", unit: "vial", packSize: 5, leadTimeDays: 7, unitCostInr: 320, isColdChain: true, ven: "vital" },
      { id: "MED_Z", name: "ORS Sachet", form: "powder", unit: "sachet", packSize: 20, leadTimeDays: 5, unitCostInr: 12, isColdChain: false, ven: "essential" },
    ],
    stock: [
      { facilityId: "FAC_A", medicineId: "MED_X", batches: [{ batchId: "A-X-1", qty: 5, expiryDate: "2027-06-01" }], dailyUsage: makeDailyUsage(1, 4, 1) },
      { facilityId: "FAC_A", medicineId: "MED_Y", batches: [{ batchId: "A-Y-1", qty: 80, expiryDate: "2027-05-01" }], dailyUsage: makeDailyUsage(2, 6, 1) },
      { facilityId: "FAC_A", medicineId: "MED_Z", batches: [{ batchId: "A-Z-1", qty: 20, expiryDate: "2027-04-01" }], dailyUsage: makeDailyUsage(3, 5, 1) },
      {
        facilityId: "FAC_B",
        medicineId: "MED_X",
        batches: [
          { batchId: "B-X-1", qty: 60, expiryDate: "2026-12-16" },
          { batchId: "B-X-2", qty: 40, expiryDate: "2027-05-01" },
        ],
        dailyUsage: makeDailyUsage(2, 7, 1),
      },
      { facilityId: "FAC_B", medicineId: "MED_Y", batches: [{ batchId: "B-Y-1", qty: 10, expiryDate: "2027-04-01" }], dailyUsage: makeDailyUsage(2, 3, 1) },
      { facilityId: "FAC_B", medicineId: "MED_Z", batches: [{ batchId: "B-Z-1", qty: 15, expiryDate: "2027-04-01" }], dailyUsage: makeDailyUsage(3, 5, 1) },
      { facilityId: "FAC_C", medicineId: "MED_X", batches: [{ batchId: "C-X-1", qty: 20, expiryDate: "2027-04-01" }], dailyUsage: makeDailyUsage(2, 5, 1) },
      { facilityId: "FAC_C", medicineId: "MED_Y", batches: [{ batchId: "C-Y-1", qty: 15, expiryDate: "2027-04-01" }], dailyUsage: makeDailyUsage(2, 4, 1) },
      { facilityId: "FAC_C", medicineId: "MED_Z", batches: [{ batchId: "C-Z-1", qty: 120, expiryDate: "2027-06-01" }], dailyUsage: makeDailyUsage(3, 7, 1) },
    ],
    routes: [
      { fromId: "FAC_B", toId: "FAC_A", transitHours: 4, distanceKm: 45, capacityUnits: 60, hasColdChain: true, costInr: 400 },
      { fromId: "FAC_A", toId: "FAC_B", transitHours: 4, distanceKm: 45, capacityUnits: 60, hasColdChain: true, costInr: 400 },
      { fromId: "FAC_A", toId: "FAC_C", transitHours: 6, distanceKm: 80, capacityUnits: 50, hasColdChain: false, costInr: 350 },
      { fromId: "FAC_C", toId: "FAC_A", transitHours: 6, distanceKm: 80, capacityUnits: 50, hasColdChain: false, costInr: 350 },
      { fromId: "FAC_B", toId: "FAC_C", transitHours: 5, distanceKm: 60, capacityUnits: 50, hasColdChain: true, costInr: 500 },
      { fromId: "FAC_C", toId: "FAC_B", transitHours: 5, distanceKm: 60, capacityUnits: 50, hasColdChain: true, costInr: 500 },
    ],
  });
}
