const UNITS = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });
const SIGNIFICANT = new Intl.NumberFormat("en-IN", { maximumSignificantDigits: 2 });
const PERCENT = new Intl.NumberFormat("en-IN", { style: "percent", maximumFractionDigits: 0 });

/** Display a unit count with Indian grouping and at most one decimal. */
export function formatUnits(units: number): string {
  return UNITS.format(units);
}

/** Display a signed slope with two significant digits; trends are often a few thousandths. */
export function formatSigned(value: number): string {
  return `${value >= 0 ? "+" : "−"}${SIGNIFICANT.format(Math.abs(value))}`;
}

/** Display a 0..1 probability as a whole percentage. */
export function formatPercent(probability: number): string {
  return PERCENT.format(probability);
}

/** Display a days-left figure as a bare number for large mono cells ("–" when there is no usage). */
export function formatDaysNumber(days: number | null): string {
  return days === null ? "–" : UNITS.format(days);
}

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
