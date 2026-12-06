import { formatInr } from "../format";
import type { NetworkAnalysis } from "../schemas";
import type { AskResponse, BriefResponse, ScenarioChange, ScenarioExplanation } from "./schemas";

const r1 = (n: number): number => Math.round(n * 10) / 10;

/** Build a deterministic brief directly from NetworkAnalysis without calling Gemini. */
export function buildFallbackBrief(analysis: NetworkAnalysis): BriefResponse {
  const atRisk = analysis.rows
    .filter((row) => row.risk !== "ok")
    .sort((a, b) => (a.daysLeft ?? Infinity) - (b.daysLeft ?? Infinity));
  const headline = `${analysis.totals.criticalCount} critical and ${analysis.totals.warningCount} warning stock items across ${analysis.rows.length} monitored rows.`;
  const causes = [
    analysis.totals.criticalCount > 0
      ? `${analysis.totals.criticalCount} facility-medicine rows are below lead-time cover.`
      : "No facility-medicine rows are currently below lead-time cover.",
    analysis.totals.unitsAtRiskOfExpiry > 0
      ? `${Math.round(analysis.totals.unitsAtRiskOfExpiry)} units risk expiring before local consumption.`
      : "No stock units are projected to expire unused.",
  ];
  const affected = atRisk
    .slice(0, 5)
    .map((r) => ({
      facilityId: r.facilityId,
      medicineId: r.medicineId,
      daysLeft: r.daysLeft === null ? null : r1(r.daysLeft),
    }));
  const proposalActions = analysis.proposals.slice(0, 3).map((p) => ({
    action: `Transfer ${p.qty} units of ${p.medicineId} from ${p.fromId} to ${p.toId}.`,
    why: `Raises receiver cover from ${r1(p.receiverDaysBefore)} to ${r1(p.receiverDaysAfter)} days.`,
    impact: `Saves ${p.unitsSavedFromExpiry} units from expiry at route cost ${formatInr(p.costInr)}.`,
  }));
  const actions =
    proposalActions.length > 0
      ? proposalActions
      : [
          {
            action: "Review procurement orders and monitor stock levels.",
            why: `Total procurement requirement is ${formatInr(analysis.totals.totalOrderCostInr)}.`,
            impact: `${analysis.orders.length} replenishment orders queued.`,
          },
        ];
  return { headline, causes, affected, actions, source: "fallback" };
}

/** Build a deterministic answer to a supply question from NetworkAnalysis. */
export function buildFallbackAsk(analysis: NetworkAnalysis, _question: string): AskResponse {
  const topRisks = analysis.rows
    .filter((row) => row.risk !== "ok")
    .sort((a, b) => (a.daysLeft ?? Infinity) - (b.daysLeft ?? Infinity))
    .slice(0, 5);
  if (topRisks.length === 0) {
    return {
      answer: `All ${analysis.rows.length} monitored rows are currently ok with ${analysis.proposals.length} transfer proposals and ${formatInr(analysis.totals.totalOrderCostInr)} in total order cost.`,
      citedRowIds: [],
      isAnswerable: true,
      source: "fallback",
    };
  }
  const summary = topRisks
    .map(
      (r) =>
        `${r.rowId} (${r.risk}, ${r.daysLeft === null ? "no usage" : `${r1(r.daysLeft)} days left`})`,
    )
    .join("; ");
  return {
    answer: `Current priority risks: ${summary}. Network totals show ${analysis.totals.criticalCount} critical items, ${Math.round(analysis.totals.unitsSavedByProposals)} units saved by transfer proposals, and ${formatInr(analysis.totals.totalOrderCostInr)} in procurement orders.`,
    citedRowIds: topRisks.map((r) => r.rowId),
    isAnswerable: true,
    source: "fallback",
  };
}

/** Build a deterministic explanation comparing before and after what-if analysis results. */
export function buildFallbackScenarioExplanation(
  before: NetworkAnalysis,
  after: NetworkAnalysis,
  change: ScenarioChange,
): ScenarioExplanation {
  const critDelta = after.totals.criticalCount - before.totals.criticalCount;
  const costDelta = Math.round(after.totals.totalOrderCostInr - before.totals.totalOrderCostInr);
  return {
    summary: `Under ${change.kind}, critical rows moved from ${before.totals.criticalCount} to ${after.totals.criticalCount} and total order cost shifted from ${formatInr(before.totals.totalOrderCostInr)} to ${formatInr(after.totals.totalOrderCostInr)}.`,
    keyChanges: [
      `Critical items changed by ${critDelta >= 0 ? `+${critDelta}` : critDelta}.`,
      `Units saved by redistribution proposals changed from ${before.totals.unitsSavedByProposals} to ${after.totals.unitsSavedByProposals}.`,
      `Procurement cost delta is ${formatInr(Math.abs(costDelta))}.`,
    ],
    recommendation:
      after.totals.criticalCount > before.totals.criticalCount
        ? "Approve inbound transfers and expedite critical procurement orders."
        : "Proceed with the standard transfer and procurement schedule.",
    source: "fallback",
  };
}
