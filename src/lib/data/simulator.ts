import { MAX_FACILITIES, MAX_MEDICINES, MAX_USAGE_DAYS, MIN_USAGE_DAYS } from "../constants";
import { addIsoDays } from "../dates";
import { AppError } from "../errors";
import {
  type Facility,
  type Medicine,
  type Network,
  NetworkSchema,
  type Route,
  type StockRecord,
} from "../schemas";

/** Configuration for generating a synthetic deterministic supply network. */
export interface SimulatorOptions {
  facilityCount: number;
  medicineCount: number;
  usageDays?: number;
  seed?: number;
  asOf?: string;
}

const KINDS: Facility["kind"][] = ["hospital", "chc", "phc"];
const VENS: Medicine["ven"][] = ["vital", "essential", "non_essential"];

/** Deterministic 32-bit mulberry32 pseudorandom number generator in [0, 1). */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** Generate N synthetic healthcare facilities. */
function buildFacilities(count: number, rng: () => number): Facility[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `FAC_${String(idx + 1).padStart(2, "0")}`,
    name: `Facility ${idx + 1}`,
    district: `District ${(idx % 4) + 1}`,
    hasColdChain: idx === 0 || rng() > 0.25,
    kind: KINDS[idx % KINDS.length] ?? "phc",
  }));
}

/** Generate M synthetic medicines across VEN tiers and cold-chain requirements. */
function buildMedicines(count: number, rng: () => number): Medicine[] {
  return Array.from({ length: count }, (_, idx) => ({
    id: `MED_${String(idx + 1).padStart(3, "0")}`,
    name: `Medicine ${idx + 1}`,
    form: idx % 3 === 0 ? "vial" : "tablet",
    unit: idx % 3 === 0 ? "vial" : "strip",
    packSize: idx % 2 === 0 ? 10 : 20,
    leadTimeDays: 4 + Math.floor(rng() * 6),
    unitCostInr: Math.round(15 + rng() * 300),
    isColdChain: idx % 4 === 0,
    ven: VENS[idx % VENS.length] ?? "essential",
  }));
}

/** Generate daily usage series with weekly seasonality and bounded random noise. */
function buildDailyUsage(usageDays: number, baseRate: number, rng: () => number): number[] {
  return Array.from({ length: usageDays }, (_, day) => {
    const seasonal = 1 + 0.25 * Math.sin((2 * Math.PI * day) / 7);
    const noise = 0.85 + 0.3 * rng();
    return Math.max(0, Math.round(baseRate * seasonal * noise * 10) / 10);
  });
}

/** Build one directed logistics route between two facilities. */
function buildRoute(from: Facility, to: Facility, rng: () => number): Route {
  const distanceKm = Math.round(20 + rng() * 110);
  return {
    fromId: from.id,
    toId: to.id,
    transitHours: Math.max(1, Math.round(distanceKm / 20)),
    distanceKm,
    capacityUnits: 40 + Math.floor(rng() * 120),
    hasColdChain: from.hasColdChain && to.hasColdChain && rng() > 0.2,
    costInr: Math.round(150 + distanceKm * 6),
  };
}

/** Generate directed routes connecting adjacent facilities and hub-to-spoke links. */
function buildRoutes(facilities: readonly Facility[], rng: () => number): Route[] {
  const routes: Route[] = [];
  for (let i = 0; i < facilities.length; i += 1) {
    for (let j = 0; j < facilities.length; j += 1) {
      const from = facilities[i];
      const to = facilities[j];
      if (i === j || from === undefined || to === undefined) continue;
      if (i === 0 || j === 0 || Math.abs(i - j) === 1) {
        routes.push(buildRoute(from, to, rng));
      }
    }
  }
  return routes;
}

/** Validate simulator size arguments against schema bounds. */
function validateOptions(facilityCount: number, medicineCount: number, usageDays: number): void {
  const invalidFac = facilityCount < 1 || facilityCount > MAX_FACILITIES;
  const invalidMed = medicineCount < 1 || medicineCount > MAX_MEDICINES;
  const invalidDays = usageDays < MIN_USAGE_DAYS || usageDays > MAX_USAGE_DAYS;
  if (invalidFac || invalidMed || invalidDays) {
    throw new AppError("VALIDATION_ERROR", "Simulator dimensions out of allowed bounds");
  }
}

/** Generate a deterministic synthetic medicine supply network for N facilities × M medicines. */
export function simulateNetwork(options: SimulatorOptions): Network {
  const usageDays = options.usageDays ?? 30;
  validateOptions(options.facilityCount, options.medicineCount, usageDays);
  const asOf = options.asOf ?? "2026-12-01";
  const rng = mulberry32(options.seed ?? 1);
  const facilities = buildFacilities(options.facilityCount, rng);
  const medicines = buildMedicines(options.medicineCount, rng);
  const stock: StockRecord[] = facilities.flatMap((facility) =>
    medicines.map((medicine) => {
      const baseRate = 1 + rng() * 5;
      const qty = Math.round(baseRate * (2 + rng() * 35));
      const expiryDays = 12 + Math.floor(rng() * 180);
      return {
        facilityId: facility.id,
        medicineId: medicine.id,
        batches: [
          {
            batchId: `${facility.id}-${medicine.id}-B1`,
            qty,
            expiryDate: addIsoDays(asOf, expiryDays),
          },
        ],
        dailyUsage: buildDailyUsage(usageDays, baseRate, rng),
      };
    }),
  );
  return NetworkSchema.parse({
    asOf,
    facilities,
    medicines,
    stock,
    routes: buildRoutes(facilities, rng),
  });
}
