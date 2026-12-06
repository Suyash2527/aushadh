/** End a phrase with one full stop; model text sometimes has one already and sometimes not. */
export function asSentence(text: string): string {
  const trimmed = text.trim();
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

/** Readable labels for the analysis enums, kept in one place so wording stays consistent. */
export const RISK_LABEL = { critical: "Critical", warning: "Warning", ok: "OK" } as const;
export const VEN_LABEL = { vital: "Vital", essential: "Essential", non_essential: "Non-essential" };
export const ACTION_LABEL = {
  transfer: "Transfer",
  use_first: "Use first",
  return_to_supplier: "Return to supplier",
} as const;
export const STATUS_LABEL = {
  pending: "Proposed",
  approved: "Approved",
  rejected: "Rejected",
  dispatched: "Dispatched",
} as const;
export const AUDIT_LABEL = { approve: "Approved", reject: "Rejected", dispatch: "Dispatched" };
