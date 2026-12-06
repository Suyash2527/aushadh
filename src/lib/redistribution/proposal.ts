import { SAFETY_BUFFER_DAYS } from "../constants";
import { type FefoResult, simulateFefo } from "../expiry/fefo";
import { forecastConsumption } from "../forecast/consumption";
import { type RiskTier, assessStockout } from "../forecast/stockout";
import type { Batch, Facility, Medicine, Route, StockRecord } from "../schemas";

/** Structured redistribution transfer proposal between two facilities. */
export interface TransferProposal {
  id: string;
  medicineId: string;
  fromId: string;
  toId: string;
  batchId: string;
  qty: number;
  transitHours: number;
  costInr: number;
  receiverDaysBefore: number;
  receiverDaysAfter: number;
  donorDaysBefore: number | null;
  donorDaysAfter: number | null;
  unitsSavedFromExpiry: number;
  reasons: string[];
}

/** Mutable facility-medicine inventory state tracked during redistribution matching. */
export interface FacilityStockState {
  facility: Facility;
  rate: number;
  floor: number;
  batches: Batch[];
  fefo: FefoResult;
  daysLeft: number | null;
  risk: RiskTier;
}

/** Build a deterministic transfer proposal identifier from its key fields. */
export function createProposalId(
  medicineId: string,
  fromId: string,
  toId: string,
  batchId: string,
): string {
  return `TR-${medicineId}-${fromId}-${toId}-${batchId}`;
}

/** Assemble a TransferProposal record with deterministic id. */
export function buildTransferProposal(params: Omit<TransferProposal, "id">): TransferProposal {
  return {
    id: createProposalId(params.medicineId, params.fromId, params.toId, params.batchId),
    ...params,
  };
}

/** Initialize mutable stock state for one facility-medicine pair. */
export function buildFacilityState(params: {
  facility: Facility;
  record: StockRecord;
  medicine: Medicine;
  asOf: string;
}): FacilityStockState {
  const { facility, record, medicine, asOf } = params;
  const { forecastDailyUsage, standardDeviation } = forecastConsumption(record.dailyUsage);
  const cloned = record.batches.map((batch) => ({ ...batch }));
  const fefo = simulateFefo(cloned, forecastDailyUsage, asOf);
  const { daysLeft, risk } = assessStockout({
    usableStock: fefo.usableStock,
    forecastDailyUsage,
    standardDeviation,
    leadTimeDays: medicine.leadTimeDays,
  });
  // Safety floor holds lead time demand plus SAFETY_BUFFER_DAYS (assumption).
  const floor = forecastDailyUsage * (medicine.leadTimeDays + SAFETY_BUFFER_DAYS);
  return { facility, rate: forecastDailyUsage, floor, batches: cloned, fefo, daysLeft, risk };
}

/** Recompute FEFO and daysLeft after mutating a facility's batches. */
export function refreshFacilityState(state: FacilityStockState, asOf: string): void {
  state.fefo = simulateFefo(state.batches, state.rate, asOf);
  state.daysLeft = state.rate <= 0 ? null : state.fefo.usableStock / state.rate;
}

/** Execute one validated batch transfer and record the TransferProposal. */
export function applyBatchTransfer(params: {
  donor: FacilityStockState;
  receiver: FacilityStockState;
  medicine: Medicine;
  route: Route;
  batch: FefoResult["batches"][number];
  qty: number;
  asOf: string;
}): TransferProposal | undefined {
  const { donor, receiver, medicine, route, batch, qty, asOf } = params;
  const donorBefore = donor.daysLeft;
  const receiverBefore = receiver.daysLeft ?? 0;
  const usableBefore = receiver.fefo.usableStock;
  const donorBatch = donor.batches.find((item) => item.batchId === batch.batchId);
  if (donorBatch === undefined || donorBatch.qty < qty) return undefined;
  donorBatch.qty -= qty;
  refreshFacilityState(donor, asOf);
  if (donor.fefo.usableStock + 1e-9 < donor.floor) {
    donorBatch.qty += qty;
    refreshFacilityState(donor, asOf);
    return undefined;
  }
  receiver.batches.push({ batchId: batch.batchId, qty, expiryDate: batch.expiryDate });
  refreshFacilityState(receiver, asOf);
  const usableGain = Math.max(0, receiver.fefo.usableStock - usableBefore);
  const saved = Math.min(qty, Math.floor(batch.unitsExpiringUnused), Math.round(usableGain));
  return buildTransferProposal({
    medicineId: medicine.id,
    fromId: donor.facility.id,
    toId: receiver.facility.id,
    batchId: batch.batchId,
    qty,
    transitHours: route.transitHours,
    costInr: route.costInr,
    receiverDaysBefore: receiverBefore,
    receiverDaysAfter: receiver.daysLeft ?? 0,
    donorDaysBefore: donorBefore,
    donorDaysAfter: donor.daysLeft,
    unitsSavedFromExpiry: saved,
    reasons: [
      receiver.risk === "critical" ? "RECEIVER_CRITICAL" : "RECEIVER_WARNING",
      saved > 0 ? "DONOR_EXPIRING_BATCH" : "DONOR_SURPLUS",
      "CHEAPEST_VALID_ROUTE",
    ],
  });
}
