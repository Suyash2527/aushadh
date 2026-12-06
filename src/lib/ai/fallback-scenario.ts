import { formatInr } from "../format";
import type { NetworkAnalysis } from "../schemas";
import type { NameBook } from "./names";
import type { ScenarioChange, ScenarioExplanation } from "./schemas";

/** The what-if change in words, naming the facilities and medicines it touches. */
export function describeChange(change: ScenarioChange, names: NameBook): string {
  if (change.kind === "demand_change") {
    const direction = change.percent >= 0 ? "rise" : "drop";
    return `a ${Math.abs(change.percent)}% ${direction} in ${names.medicine(change.medicineId)} use at ${names.facility(change.facilityId)}`;
  }
  if (change.kind === "route_closed") {
    return `the route from ${names.facility(change.fromId)} to ${names.facility(change.toId)} closed`;
  }
  return `a ${change.days}-day supplier lead time for ${names.medicine(change.medicineId)}`;
}

/** How the order total moved, without a sign the reader has to decode. */
function costChange(before: number, after: number): string {
  const delta = Math.round(after - before);
  if (delta === 0) return "The order total is unchanged.";
  return `The order total ${delta > 0 ? "rises" : "falls"} by ${formatInr(Math.abs(delta))}.`;
}

/** Build a deterministic explanation comparing before and after what-if analysis results. */
export function buildFallbackScenarioExplanation(
  before: NetworkAnalysis,
  after: NetworkAnalysis,
  change: ScenarioChange,
  names: NameBook,
): ScenarioExplanation {
  const b = before.totals;
  const a = after.totals;
  return {
    summary: `With ${describeChange(change, names)}, critical stock lines go from ${b.criticalCount} to ${a.criticalCount} and the order total goes from ${formatInr(b.totalOrderCostInr)} to ${formatInr(a.totalOrderCostInr)}.`,
    keyChanges: [
      `Critical stock lines: ${b.criticalCount} before, ${a.criticalCount} after.`,
      `Units saved from expiry by transfers: ${b.unitsSavedByProposals} before, ${a.unitsSavedByProposals} after.`,
      costChange(b.totalOrderCostInr, a.totalOrderCostInr),
    ],
    recommendation:
      a.criticalCount > b.criticalCount
        ? "Approve the inbound transfers and send the critical orders first."
        : "Go ahead with the planned transfers and orders.",
    source: "fallback",
  };
}
