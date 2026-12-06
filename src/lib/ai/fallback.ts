import { formatDays, formatInr, formatQuantity } from "../format";
import type { FacilityMedicineRow, NetworkAnalysis } from "../schemas";
import type { NameBook } from "./names";
import type { AskResponse, BriefResponse } from "./schemas";

const r1 = (n: number): number => Math.round(n * 10) / 10;

/** "1 stock line" / "9 stock lines": one facility's stock of one medicine is one line. */
function stockLines(count: number): string {
  return `${count} stock ${count === 1 ? "line" : "lines"}`;
}

/** "9 stock lines across 3 facilities", counted from the analysis rows. */
function networkScope(analysis: NetworkAnalysis): string {
  const facilities = new Set(analysis.rows.map((r) => r.facilityId)).size;
  const facilityWord = facilities === 1 ? "facility" : "facilities";
  return `${stockLines(analysis.rows.length)} across ${facilities} ${facilityWord}`;
}

/** "is" for one, "are" for several. */
function isAre(count: number): string {
  return count === 1 ? "is" : "are";
}

/** Stock lines that are not OK, soonest to run out first. */
function rowsAtRisk(analysis: NetworkAnalysis): FacilityMedicineRow[] {
  return analysis.rows
    .filter((row) => row.risk !== "ok")
    .sort((a, b) => (a.daysLeft ?? Infinity) - (b.daysLeft ?? Infinity));
}

/** Why stock is short or wasted, in the terms a district pharmacist uses. */
function briefCauses(analysis: NetworkAnalysis): string[] {
  const { criticalCount, unitsAtRiskOfExpiry } = analysis.totals;
  return [
    criticalCount > 0
      ? `${stockLines(criticalCount)} will run out before a new supply order can arrive.`
      : "No stock line is expected to run out before a new supply order can arrive.",
    unitsAtRiskOfExpiry > 0
      ? `${unitsAtRiskOfExpiry} units will expire before they can be dispensed.`
      : "No stock is expected to expire unused.",
  ];
}

/** The first three transfers as actions; the expiry saving is only mentioned when there is one. */
function transferActions(analysis: NetworkAnalysis, names: NameBook): BriefResponse["actions"] {
  return analysis.proposals.slice(0, 3).map((p) => {
    const unit = names.unit(p.medicineId);
    const to = names.facility(p.toId);
    const cost = formatInr(p.costInr);
    const what = `${formatQuantity(p.qty, unit)} of ${names.medicine(p.medicineId)}`;
    const before = formatDays(r1(p.receiverDaysBefore));
    const after = formatDays(r1(p.receiverDaysAfter));
    return {
      action: `Transfer ${what} from ${names.facility(p.fromId)} to ${to}.`,
      why: `${to} goes from ${before} to ${after} of stock.`,
      impact:
        p.unitsSavedFromExpiry > 0
          ? `Saves ${formatQuantity(p.unitsSavedFromExpiry, unit)} from expiry; transport costs ${cost}.`
          : `Transport costs ${cost}.`,
    };
  });
}

/** Build a deterministic brief directly from NetworkAnalysis without calling Gemini. */
export function buildFallbackBrief(analysis: NetworkAnalysis, names: NameBook): BriefResponse {
  const { criticalCount, warningCount } = analysis.totals;
  const critical = `${criticalCount} of ${networkScope(analysis)} ${isAre(criticalCount)} critical`;
  const headline = `${critical} and ${warningCount} more ${isAre(warningCount)} on warning.`;
  const affected = rowsAtRisk(analysis)
    .slice(0, 5)
    .map((r) => ({
      facilityId: r.facilityId,
      medicineId: r.medicineId,
      daysLeft: r.daysLeft === null ? null : r1(r.daysLeft),
    }));
  const transfers = transferActions(analysis, names);
  const actions =
    transfers.length > 0
      ? transfers
      : [
          {
            action: "Review the order list and check stock levels.",
            why: `Orders needed total ${formatInr(analysis.totals.totalOrderCostInr)}.`,
            impact: `${analysis.orders.length} orders are waiting.`,
          },
        ];
  return { headline, causes: briefCauses(analysis), affected, actions, source: "fallback" };
}

/** "Insulin Glargine at CHC B (critical, 4 days left)". */
function describeRow(row: FacilityMedicineRow, names: NameBook): string {
  const days = row.daysLeft === null ? "no recent use" : `${formatDays(r1(row.daysLeft))} left`;
  return `${names.medicine(row.medicineId)} at ${names.facility(row.facilityId)} (${row.risk}, ${days})`;
}

/**
 * Answer used when Gemini is unavailable. Without a model the question cannot be interpreted, so
 * the answer is a status summary that covers what most questions ask: what is short and what to do.
 */
export function buildFallbackAsk(analysis: NetworkAnalysis, names: NameBook): AskResponse {
  const top = rowsAtRisk(analysis).slice(0, 5);
  const orderTotal = formatInr(analysis.totals.totalOrderCostInr);
  const totals = `${analysis.proposals.length} transfers are proposed and orders total ${orderTotal}.`;
  if (top.length === 0) {
    return {
      answer: `All ${networkScope(analysis)} are OK. ${totals}`,
      citedRowIds: [],
      isAnswerable: true,
      source: "fallback",
    };
  }
  const saved = analysis.totals.unitsSavedByProposals;
  const savedText = saved > 0 ? ` Proposed transfers would save ${saved} units from expiry.` : "";
  const urgent = top.map((r) => describeRow(r, names)).join("; ");
  const { criticalCount } = analysis.totals;
  const criticalText = `${stockLines(criticalCount)} ${isAre(criticalCount)} critical in total.`;
  return {
    answer: `Most urgent: ${urgent}. ${criticalText}${savedText} ${totals}`,
    citedRowIds: top.map((r) => r.rowId),
    isAnswerable: true,
    source: "fallback",
  };
}
