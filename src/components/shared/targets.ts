/** Element id of a transfer card, so "Act now" can open Transfers and focus it. */
export function transferTargetId(proposalId: string): string {
  return `transfer-${proposalId}`;
}

/** Element id of an order row. */
export function orderTargetId(facilityId: string, medicineId: string): string {
  return `order-${facilityId}-${medicineId}`;
}

/** Element id of a batch row on the Expiry tab. */
export function batchTargetId(facilityId: string, medicineId: string, batchId: string): string {
  return `batch-${facilityId}-${medicineId}-${batchId}`;
}

/** Opens a tab and focuses one element in it. */
export type GoTo = (tab: "expiry" | "transfers" | "orders", elementId: string) => void;
