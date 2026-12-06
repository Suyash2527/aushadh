import { VEN_PRIORITY } from "../constants";
import type { RiskTier } from "../forecast/stockout";
import type { ReorderRecommendation } from "./reorder";

/** Budget allocation decision for a single procurement order. */
export type BudgetStatus = "funded" | "deferred";

/** Procurement order annotated with budget funding outcome and shortfall. */
export interface BudgetedOrder extends ReorderRecommendation {
  status: BudgetStatus;
  shortfallInr: number;
}

/** Summary of prioritizing procurement orders within a fixed INR budget. */
export interface BudgetAllocationResult {
  budgetInr: number;
  orders: BudgetedOrder[];
  totalRequiredInr: number;
  totalFundedInr: number;
  remainingBudgetInr: number;
  totalShortfallInr: number;
}

const RISK_PRIORITY: Record<RiskTier, number> = {
  critical: 0,
  warning: 1,
  ok: 2,
};

/** Sort orders by VEN priority, then risk tier, then lowest daysLeft. */
function compareOrders(left: ReorderRecommendation, right: ReorderRecommendation): number {
  const venCmp = VEN_PRIORITY[left.ven] - VEN_PRIORITY[right.ven];
  if (venCmp !== 0) {
    return venCmp;
  }
  const riskCmp = RISK_PRIORITY[left.risk] - RISK_PRIORITY[right.risk];
  if (riskCmp !== 0) {
    return riskCmp;
  }
  const daysCmp = (left.daysLeft ?? Infinity) - (right.daysLeft ?? Infinity);
  return daysCmp !== 0
    ? daysCmp
    : `${left.facilityId}:${left.medicineId}`.localeCompare(
        `${right.facilityId}:${right.medicineId}`,
      );
}

/** Allocate a rupee budget across procurement orders by VEN priority then risk. */
export function allocateBudget(
  recommendations: readonly ReorderRecommendation[],
  budgetInr: number,
): BudgetAllocationResult {
  const safeBudget = Math.max(0, budgetInr);
  const sorted = recommendations.filter((item) => item.orderQty > 0).sort(compareOrders);
  let remaining = safeBudget;
  let totalRequiredInr = 0;
  let totalFundedInr = 0;
  let isExhausted = false;
  const orders: BudgetedOrder[] = sorted.map((order) => {
    totalRequiredInr += order.estimatedCostInr;
    if (!isExhausted && order.estimatedCostInr <= remaining) {
      remaining -= order.estimatedCostInr;
      totalFundedInr += order.estimatedCostInr;
      return { ...order, status: "funded", shortfallInr: 0 };
    }
    isExhausted = true;
    const shortfallInr = Math.max(0, order.estimatedCostInr - remaining);
    return { ...order, status: "deferred", shortfallInr };
  });
  return {
    budgetInr: safeBudget,
    orders,
    totalRequiredInr,
    totalFundedInr,
    remainingBudgetInr: remaining,
    totalShortfallInr: Math.max(0, totalRequiredInr - safeBudget),
  };
}
