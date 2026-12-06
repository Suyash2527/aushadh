import { HOURS_PER_DAY } from "../constants";
import { forecastConsumption } from "../forecast/consumption";
import { validateTransferRoute } from "../redistribution/constraints";
import type { Facility, Medicine, Network, Route, StockRecord } from "../schemas";
import { wholeExpiringUnits } from "../units";
import { type BatchConsumption, simulateFefo } from "./fefo";

/** Suggested disposition for batches with projected expiry waste. */
export type ExpiryActionType = "transfer" | "use_first" | "return_to_supplier";

/** Short machine-readable reason code for an expiry action. */
export type ExpiryActionReason =
  | "BATCH_EXPIRED"
  | "TRANSFER_SURPLUS_TO_DEMAND"
  | "PRIORITISE_FEFO_DISPENSING"
  | "NO_DEMAND_RETURN_SUPPLIER";

/** Actionable disposition recommendation for an expiring batch. */
export interface ExpiryAction {
  facilityId: string;
  medicineId: string;
  batchId: string;
  unitsExpiringUnused: number;
  action: ExpiryActionType;
  reasonCode: ExpiryActionReason;
  targetFacilityId?: string;
}

interface CandidateContext {
  sourceFacilityId: string;
  medicine: Medicine;
  batch: BatchConsumption;
  network: Network;
  facilityMap: ReadonlyMap<string, Facility>;
  usageRates: ReadonlyMap<string, number>;
}

/** Check route constraints and destination demand before batch expiry. */
function canDestinationUseBatch(route: Route, ctx: CandidateContext): boolean {
  const validation = validateTransferRoute({
    route,
    medicine: ctx.medicine,
    destinationFacility: ctx.facilityMap.get(route.toId),
    batchDaysToExpiry: ctx.batch.daysToExpiry,
    qty: 1,
  });
  if (!validation.isValid) return false;
  const destRate = ctx.usageRates.get(route.toId) ?? 0;
  const remainingDays = ctx.batch.daysToExpiry - route.transitHours / HOURS_PER_DAY;
  return destRate * remainingDays >= 1;
}

/** Find the cheapest valid destination facility that can consume units before expiry. */
function findTransferTarget(ctx: CandidateContext): string | undefined {
  const candidates = ctx.network.routes
    .filter((route) => route.fromId === ctx.sourceFacilityId)
    .sort((left, right) => left.costInr - right.costInr);
  return candidates.find((route) => canDestinationUseBatch(route, ctx))?.toId;
}

/** Classify a single expiring batch into transfer, use_first, or return_to_supplier. */
function classifyBatchAction(ctx: CandidateContext, localRate: number): ExpiryAction {
  const base = {
    facilityId: ctx.sourceFacilityId,
    medicineId: ctx.medicine.id,
    batchId: ctx.batch.batchId,
    unitsExpiringUnused: wholeExpiringUnits(ctx.batch.unitsExpiringUnused),
  };
  if (ctx.batch.daysToExpiry <= 0) {
    return { ...base, action: "return_to_supplier", reasonCode: "BATCH_EXPIRED" };
  }
  const targetFacilityId = findTransferTarget(ctx);
  if (targetFacilityId !== undefined) {
    return {
      ...base,
      action: "transfer",
      reasonCode: "TRANSFER_SURPLUS_TO_DEMAND",
      targetFacilityId,
    };
  }
  if (localRate > 0) {
    return { ...base, action: "use_first", reasonCode: "PRIORITISE_FEFO_DISPENSING" };
  }
  return { ...base, action: "return_to_supplier", reasonCode: "NO_DEMAND_RETURN_SUPPLIER" };
}

/** Compute usage rate map per facility for a given medicine. */
function buildUsageRateMap(stock: readonly StockRecord[], medicineId: string): Map<string, number> {
  const rates = new Map<string, number>();
  for (const record of stock) {
    if (record.medicineId === medicineId) {
      rates.set(record.facilityId, forecastConsumption(record.dailyUsage).forecastDailyUsage);
    }
  }
  return rates;
}

/** Suggest expiry actions for one facility-medicine stock record. */
export function suggestExpiryActions(
  network: Network,
  facilityId: string,
  medicineId: string,
): ExpiryAction[] {
  const medicine = network.medicines.find((item) => item.id === medicineId);
  const record = network.stock.find(
    (item) => item.facilityId === facilityId && item.medicineId === medicineId,
  );
  if (medicine === undefined || record === undefined) return [];
  const facilityMap = new Map(network.facilities.map((fac) => [fac.id, fac]));
  const usageRates = buildUsageRateMap(network.stock, medicineId);
  const localRate = usageRates.get(facilityId) ?? 0;
  const fefo = simulateFefo(record.batches, localRate, network.asOf);
  return fefo.batches
    .filter((batch) => batch.unitsExpiringUnused > 0)
    .map((batch) =>
      classifyBatchAction(
        { sourceFacilityId: facilityId, medicine, batch, network, facilityMap, usageRates },
        localRate,
      ),
    );
}
