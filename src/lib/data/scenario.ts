import { type Network, NetworkSchema } from "../schemas";
import { SCENARIO_FACILITIES, SCENARIO_MEDICINES, SCENARIO_ROUTES } from "./scenario-catalog";

/** Build a deterministic 30-day usage series with periodic mild demand spikes. */
function makeDailyUsage(base: number, spikeEvery: number, spikeDelta: number): number[] {
  return Array.from({ length: 30 }, (_, day) =>
    day % spikeEvery === spikeEvery - 1 ? base + spikeDelta : base,
  );
}

/** Stock and 30-day usage tuned so A runs out of X in about 4 days and part of B's X expires unused. */
const SCENARIO_STOCK = [
  {
    facilityId: "FAC_A",
    medicineId: "MED_X",
    batches: [{ batchId: "A-X-1", qty: 5, expiryDate: "2027-06-01" }],
    dailyUsage: makeDailyUsage(1, 4, 1),
  },
  {
    facilityId: "FAC_A",
    medicineId: "MED_Y",
    batches: [{ batchId: "A-Y-1", qty: 80, expiryDate: "2027-05-01" }],
    dailyUsage: makeDailyUsage(2, 6, 1),
  },
  {
    facilityId: "FAC_A",
    medicineId: "MED_Z",
    batches: [{ batchId: "A-Z-1", qty: 20, expiryDate: "2027-04-01" }],
    dailyUsage: makeDailyUsage(3, 5, 1),
  },
  {
    facilityId: "FAC_B",
    medicineId: "MED_X",
    batches: [
      { batchId: "B-X-1", qty: 60, expiryDate: "2026-12-16" },
      { batchId: "B-X-2", qty: 40, expiryDate: "2027-05-01" },
    ],
    dailyUsage: makeDailyUsage(2, 7, 1),
  },
  {
    facilityId: "FAC_B",
    medicineId: "MED_Y",
    batches: [{ batchId: "B-Y-1", qty: 10, expiryDate: "2027-04-01" }],
    dailyUsage: makeDailyUsage(2, 3, 1),
  },
  {
    facilityId: "FAC_B",
    medicineId: "MED_Z",
    batches: [{ batchId: "B-Z-1", qty: 15, expiryDate: "2027-04-01" }],
    dailyUsage: makeDailyUsage(3, 5, 1),
  },
  {
    facilityId: "FAC_C",
    medicineId: "MED_X",
    batches: [{ batchId: "C-X-1", qty: 20, expiryDate: "2027-04-01" }],
    dailyUsage: makeDailyUsage(2, 5, 1),
  },
  {
    facilityId: "FAC_C",
    medicineId: "MED_Y",
    batches: [{ batchId: "C-Y-1", qty: 15, expiryDate: "2027-04-01" }],
    dailyUsage: makeDailyUsage(2, 4, 1),
  },
  {
    facilityId: "FAC_C",
    medicineId: "MED_Z",
    batches: [{ batchId: "C-Z-1", qty: 120, expiryDate: "2027-06-01" }],
    dailyUsage: makeDailyUsage(3, 7, 1),
  },
];

/** Return the default three-facility, three-medicine reference scenario. */
export function createDefaultScenario(): Network {
  return NetworkSchema.parse({
    asOf: "2026-12-01",
    facilities: SCENARIO_FACILITIES,
    medicines: SCENARIO_MEDICINES,
    stock: SCENARIO_STOCK,
    routes: SCENARIO_ROUTES,
  });
}
