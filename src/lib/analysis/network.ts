import { type ExpiryAction, suggestExpiryActions } from "../expiry/actions";
import { simulateFefo } from "../expiry/fefo";
import { forecastConsumption } from "../forecast/consumption";
import { assessStockout } from "../forecast/stockout";
import { allocateBudget } from "../procurement/budget";
import { type ReorderRecommendation, computeReorder } from "../procurement/reorder";
import { matchRedistribution } from "../redistribution/match";
import type { TransferProposal } from "../redistribution/proposal";
import type {
  FacilityMedicineRow,
  Medicine,
  Network,
  NetworkAnalysis,
  StockRecord,
} from "../schemas";
import { wholeExpiringUnits, wholeUsableUnits } from "../units";

/** Optional parameters controlling network analysis budget and approved inbound transfers. */
export interface AnalyzeNetworkOptions {
  budgetInr?: number;
  approvedProposalIds?: readonly string[];
}

interface EvaluatedRecord {
  record: StockRecord;
  medicine: Medicine;
  row: FacilityMedicineRow;
  standardDeviation: number;
}

/** Evaluate forecast, FEFO, stockout, and expiry actions for one stock record. */
function evaluateRecord(
  network: Network,
  record: StockRecord,
  medicine: Medicine,
): { evaluated: EvaluatedRecord; actions: ExpiryAction[] } {
  const forecast = forecastConsumption(record.dailyUsage);
  const fefo = simulateFefo(record.batches, forecast.forecastDailyUsage, network.asOf);
  const stockout = assessStockout({
    usableStock: fefo.usableStock,
    forecastDailyUsage: forecast.forecastDailyUsage,
    standardDeviation: forecast.standardDeviation,
    leadTimeDays: medicine.leadTimeDays,
  });
  const actions = suggestExpiryActions(network, record.facilityId, record.medicineId);
  const row: FacilityMedicineRow = {
    rowId: `${record.facilityId}:${record.medicineId}`,
    facilityId: record.facilityId,
    medicineId: record.medicineId,
    usableStock: wholeUsableUnits(fefo.usableStock),
    rate: forecast.forecastDailyUsage,
    trend: forecast.slope,
    daysLeft: stockout.daysLeft,
    hasNoStockoutRisk: stockout.hasNoStockoutRisk,
    probability: stockout.stockoutProbability,
    risk: stockout.risk,
    expiringUnits: wholeExpiringUnits(fefo.totalExpiringUnused),
  };
  return {
    evaluated: { record, medicine, row, standardDeviation: forecast.standardDeviation },
    actions,
  };
}

/** Sum approved inbound transfer quantities per facility-medicine key. */
function buildApprovedInboundMap(
  proposals: readonly TransferProposal[],
  approvedIds: readonly string[],
): Map<string, number> {
  const allowed = new Set(approvedIds);
  const inbound = new Map<string, number>();
  for (const p of proposals) {
    if (allowed.has(p.id))
      inbound.set(
        `${p.toId}\0${p.medicineId}`,
        (inbound.get(`${p.toId}\0${p.medicineId}`) ?? 0) + p.qty,
      );
  }
  return inbound;
}

/** Build procurement recommendations using FEFO usable stock and approved inbound transfers. */
function buildRecommendations(
  evaluated: readonly EvaluatedRecord[],
  inbound: ReadonlyMap<string, number>,
  asOf: string,
): ReorderRecommendation[] {
  return evaluated.map(({ record, medicine, row, standardDeviation }) =>
    computeReorder({
      facilityId: record.facilityId,
      medicineId: record.medicineId,
      asOf,
      forecastDailyUsage: row.rate,
      standardDeviation,
      leadTimeDays: medicine.leadTimeDays,
      packSize: medicine.packSize,
      unitCostInr: medicine.unitCostInr,
      ven: medicine.ven,
      risk: row.risk,
      usableStock: row.usableStock,
      daysLeft: row.daysLeft,
      hasNoStockoutRisk: row.hasNoStockoutRisk,
      approvedInboundTransfers: inbound.get(`${record.facilityId}\0${record.medicineId}`) ?? 0,
    }),
  );
}

/** Run the complete supply analysis pipeline across forecast, expiry, redistribution, procurement, and budget. */
export function analyzeNetwork(
  network: Network,
  options: AnalyzeNetworkOptions = {},
): NetworkAnalysis {
  const medicineMap = new Map(network.medicines.map((med) => [med.id, med]));
  const evaluated: EvaluatedRecord[] = [];
  const expiryActions: ExpiryAction[] = [];
  for (const record of network.stock) {
    const medicine = medicineMap.get(record.medicineId);
    if (medicine === undefined) continue;
    const result = evaluateRecord(network, record, medicine);
    evaluated.push(result.evaluated);
    expiryActions.push(...result.actions);
  }
  const proposals = matchRedistribution(network);
  const inbound = buildApprovedInboundMap(proposals, options.approvedProposalIds ?? []);
  const recommendations = buildRecommendations(evaluated, inbound, network.asOf);
  const unboundedCost = recommendations.reduce((sum, item) => sum + item.estimatedCostInr, 0);
  const budgetResult = allocateBudget(recommendations, options.budgetInr ?? unboundedCost);
  const rows = evaluated.map((item) => item.row);
  return {
    asOf: network.asOf,
    rows,
    expiryActions,
    proposals,
    orders: budgetResult.orders,
    totals: {
      criticalCount: rows.filter((r) => r.risk === "critical").length,
      warningCount: rows.filter((r) => r.risk === "warning").length,
      unitsAtRiskOfExpiry: rows.reduce((sum, r) => sum + r.expiringUnits, 0),
      unitsSavedByProposals: proposals.reduce((sum, p) => sum + p.unitsSavedFromExpiry, 0),
      totalOrderCostInr: budgetResult.totalRequiredInr,
      totalDeferredCostInr: budgetResult.orders
        .filter((o) => o.status === "deferred")
        .reduce((sum, o) => sum + o.estimatedCostInr, 0),
    },
  };
}
