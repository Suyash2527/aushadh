import { diffIsoDays } from "../dates";
import type { Batch } from "../schemas";

/** Per-batch FEFO consumption and expiry outcome. */
export interface BatchConsumption {
  batchId: string;
  qty: number;
  unitsUsed: number;
  unitsExpiringUnused: number;
  expiryDate: string;
  daysToExpiry: number;
}

/** Aggregate FEFO simulation output across all batches of a stock record. */
export interface FefoResult {
  batches: BatchConsumption[];
  usableStock: number;
  totalExpiringUnused: number;
}

interface WorkingBatch {
  batchId: string;
  qty: number;
  remaining: number;
  used: number;
  expiredUnused: number;
  expiryDate: string;
  daysToExpiry: number;
}

/** Sort batches earliest-expiry first with deterministic batchId tie-breaking. */
function buildSortedWorkingBatches(
  batches: readonly Batch[],
  asOf: string,
): WorkingBatch[] {
  return [...batches]
    .sort((left, right) => {
      const dateCmp = left.expiryDate.localeCompare(right.expiryDate);
      return dateCmp !== 0
        ? dateCmp
        : left.batchId.localeCompare(right.batchId);
    })
    .map((batch) => {
      const daysToExpiry = diffIsoDays(asOf, batch.expiryDate);
      const isExpired = daysToExpiry <= 0;
      return {
        batchId: batch.batchId,
        qty: batch.qty,
        remaining: isExpired ? 0 : batch.qty,
        used: 0,
        expiredUnused: isExpired ? batch.qty : 0,
        expiryDate: batch.expiryDate,
        daysToExpiry,
      };
    });
}

/** Consume one day's demand across non-expired batches in FEFO order. */
function consumeOneDay(working: WorkingBatch[], day: number, rate: number): number {
  let demand = rate;
  let activeRemaining = 0;
  for (const batch of working) {
    if (batch.remaining <= 0) {
      continue;
    }
    if (batch.daysToExpiry <= day) {
      batch.expiredUnused += batch.remaining;
      batch.remaining = 0;
      continue;
    }
    const taken = Math.min(batch.remaining, demand);
    batch.used += taken;
    batch.remaining -= taken;
    demand -= taken;
    activeRemaining += batch.remaining;
  }
  return activeRemaining;
}

/** Finalize remaining unconsumed units as expired once simulation horizon ends. */
function toFefoResult(
  working: WorkingBatch[],
  hasUsage: boolean,
): FefoResult {
  let usableStock = 0;
  let totalExpiringUnused = 0;
  const batches: BatchConsumption[] = working.map((batch) => {
    const expiredUnused = batch.expiredUnused + batch.remaining;
    const usable = hasUsage
      ? batch.used
      : batch.daysToExpiry > 0
        ? batch.qty
        : 0;
    usableStock += usable;
    totalExpiringUnused += expiredUnused;
    return {
      batchId: batch.batchId,
      qty: batch.qty,
      unitsUsed: batch.used,
      unitsExpiringUnused: expiredUnused,
      expiryDate: batch.expiryDate,
      daysToExpiry: batch.daysToExpiry,
    };
  });
  return { batches, usableStock, totalExpiringUnused };
}

/** Simulate day-by-day FEFO consumption at forecastDailyUsage starting on asOf. */
export function simulateFefo(
  batches: readonly Batch[],
  forecastDailyUsage: number,
  asOf: string,
): FefoResult {
  const working = buildSortedWorkingBatches(batches, asOf);
  if (forecastDailyUsage <= 0) {
    return toFefoResult(working, false);
  }
  const maxDays = working.reduce(
    (limit, batch) => Math.max(limit, batch.daysToExpiry),
    0,
  );
  for (let day = 0; day < maxDays; day += 1) {
    const remaining = consumeOneDay(working, day, forecastDailyUsage);
    if (remaining <= 0) {
      break;
    }
  }
  return toFefoResult(working, true);
}
