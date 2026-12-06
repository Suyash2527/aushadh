import type { TransferStatus } from "@/lib/workflow/approvals";
import type { Proposal } from "../shared/types";

/** Key for one facility-medicine pair. */
export function cellKey(facilityId: string, medicineId: string): string {
  return `${facilityId}|${medicineId}`;
}

/**
 * Receiver days-left after approved transfers, taken from the analysis (receiverDaysAfter).
 * The matcher applies proposals in sequence, so each one's "after" already counts the earlier
 * proposals into the same pair; the last approved one is shown. If an earlier one was rejected
 * that figure is optimistic, which is why the cell labels it "after transfer", not a forecast.
 */
export function projectedDays(
  proposals: readonly Proposal[],
  statusOf: (id: string) => TransferStatus,
): Map<string, number> {
  const projected = new Map<string, number>();
  for (const proposal of proposals) {
    const status = statusOf(proposal.id);
    if (status === "approved" || status === "dispatched") {
      projected.set(cellKey(proposal.toId, proposal.medicineId), proposal.receiverDaysAfter);
    }
  }
  return projected;
}
