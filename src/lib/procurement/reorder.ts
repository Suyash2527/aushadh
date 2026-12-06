import { REVIEW_PERIOD_DAYS, Z_SCORE_BY_VEN } from "../constants";
import { addIsoDays } from "../dates";
import type { RiskTier } from "../forecast/stockout";
import type { VenCategory } from "../schemas";

/** Input parameters for computing a facility-medicine reorder recommendation. */
export interface ReorderInput {
  facilityId: string;
  medicineId: string;
  asOf: string;
  forecastDailyUsage: number;
  standardDeviation: number;
  leadTimeDays: number;
  packSize: number;
  unitCostInr: number;
  ven: VenCategory;
  risk: RiskTier;
  usableStock: number;
  daysLeft: number | null;
  hasNoStockoutRisk?: boolean;
  approvedInboundTransfers?: number;
  unitsExpiringBeforeArrival?: number;
  reviewDays?: number;
}

/** Calculated reorder targets, quantity, cost, and latest order date. */
export interface ReorderRecommendation {
  facilityId: string;
  medicineId: string;
  ven: VenCategory;
  risk: RiskTier;
  daysLeft: number | null;
  hasNoStockoutRisk: boolean;
  safetyStock: number;
  reorderPoint: number;
  orderUpTo: number;
  orderQty: number;
  estimatedCostInr: number;
  orderBy: string | null;
}

/** Round raw order quantity UP to the nearest integer multiple of packSize. */
export function roundUpToPackSize(rawQty: number, packSize: number): number {
  if (rawQty <= 0) {
    return 0;
  }
  const safePack = Math.max(1, Math.trunc(packSize));
  return Math.ceil(rawQty / safePack) * safePack;
}

/**
 * Compute safety stock, reorder point, order-up-to level and a pack-rounded order quantity.
 * `usableStock` comes from the FEFO simulation and already excludes units that expire locally,
 * so `unitsExpiringBeforeArrival` must not count that waste a second time.
 */
export function computeReorder(input: ReorderInput): ReorderRecommendation {
  const reviewDays = input.reviewDays ?? REVIEW_PERIOD_DAYS;
  const zScore = Z_SCORE_BY_VEN[input.ven];
  const safetyStock = zScore * input.standardDeviation * Math.sqrt(Math.max(0, input.leadTimeDays));
  const reorderPoint = input.forecastDailyUsage * input.leadTimeDays + safetyStock;
  const orderUpTo = input.forecastDailyUsage * (input.leadTimeDays + reviewDays) + safetyStock;
  const inbound = input.approvedInboundTransfers ?? 0;
  const expiringBeforeArrival = input.unitsExpiringBeforeArrival ?? 0;
  const netPosition = input.usableStock + inbound - expiringBeforeArrival;
  const rawOrderQty = Math.max(0, orderUpTo - netPosition);
  const orderQty = roundUpToPackSize(rawOrderQty, input.packSize);
  const estimatedCostInr = orderQty * input.unitCostInr;
  const hasNoStockoutRisk =
    input.hasNoStockoutRisk ?? (input.daysLeft === null || !Number.isFinite(input.daysLeft));
  const orderBy =
    input.daysLeft !== null && Number.isFinite(input.daysLeft)
      ? addIsoDays(input.asOf, Math.max(0, Math.floor(input.daysLeft - input.leadTimeDays)))
      : null;
  return {
    facilityId: input.facilityId,
    medicineId: input.medicineId,
    ven: input.ven,
    risk: input.risk,
    daysLeft: hasNoStockoutRisk ? null : input.daysLeft,
    hasNoStockoutRisk,
    safetyStock,
    reorderPoint,
    orderUpTo,
    orderQty,
    estimatedCostInr,
    orderBy,
  };
}
