import type { NetworkAnalysis } from "@/lib/schemas";
import type { Lookup } from "../shared/lookup";
import type { Proposal } from "../shared/types";

/** "Should CHC B send Amoxicillin 500mg to District Hospital A?" */
function transferQuestion(transfer: Proposal, lookup: Lookup): string {
  const from = lookup.facilityName(transfer.fromId);
  const to = lookup.facilityName(transfer.toId);
  return `Should ${from} send ${lookup.medicineName(transfer.medicineId)} to ${to}?`;
}

/** Three questions worth asking about this network, built from its most urgent items. */
export function suggestedQuestions(analysis: NetworkAnalysis, lookup: Lookup): string[] {
  const urgent = [...analysis.rows]
    .filter((row) => row.risk !== "ok")
    .sort((a, b) => (a.daysLeft ?? Infinity) - (b.daysLeft ?? Infinity))[0];
  const transfer = analysis.proposals[0];
  return [
    urgent === undefined
      ? "Which stock runs out first?"
      : `Why is ${lookup.medicineName(urgent.medicineId)} short at ${lookup.facilityName(urgent.facilityId)}?`,
    transfer === undefined
      ? "Where is stock about to expire unused?"
      : transferQuestion(transfer, lookup),
    "What should we order first, and by when?",
  ];
}
