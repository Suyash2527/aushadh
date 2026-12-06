import { parseIsoDateMs } from "./dates";

const INR_FORMATTER = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const UNITS_FORMATTER = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 1 });
const WHOLE_FORMATTER = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const SIGNIFICANT_FORMATTER = new Intl.NumberFormat("en-IN", { maximumSignificantDigits: 2 });
const PERCENT_FORMATTER = new Intl.NumberFormat("en-IN", {
  style: "percent",
  maximumFractionDigits: 0,
});

const DATE_FORMATTER = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** Format a rupee amount using Indian numbering (en-IN) grouping. */
export function formatInr(amount: number): string {
  if (!Number.isFinite(amount)) {
    return "₹0";
  }
  return INR_FORMATTER.format(amount);
}

/** Format an ISO YYYY-MM-DD date into a readable UTC calendar label. */
export function formatDate(isoDate: string): string {
  const ms = parseIsoDateMs(isoDate);
  return DATE_FORMATTER.format(new Date(ms));
}

/** Whole units with their dispensing unit, pluralised: "12 strips", "1 vial". */
export function formatQuantity(qty: number, unit: string): string {
  const plural = qty === 1 || unit.endsWith("s") ? unit : `${unit}s`;
  return `${WHOLE_FORMATTER.format(qty)} ${plural}`;
}

/** Format a day count into a readable duration label. */
export function formatDays(days: number | null): string {
  if (days === null || !Number.isFinite(days)) {
    return "No usage";
  }
  const rounded = Math.round(days * 10) / 10;
  return `${UNITS_FORMATTER.format(rounded)} ${rounded === 1 ? "day" : "days"}`;
}

/** A days-left figure as a bare number for large mono cells ("–" when there is no usage). */
export function formatDaysNumber(days: number | null): string {
  return days === null ? "–" : UNITS_FORMATTER.format(days);
}

/** A unit count with Indian grouping and at most one decimal (rates can be fractional). */
export function formatUnits(units: number): string {
  return UNITS_FORMATTER.format(units);
}

/** A signed slope with two significant digits; trends are often a few thousandths. */
export function formatSigned(value: number): string {
  return `${value >= 0 ? "+" : "−"}${SIGNIFICANT_FORMATTER.format(Math.abs(value))}`;
}

/** A 0..1 probability as a whole percentage. */
export function formatPercent(probability: number): string {
  return PERCENT_FORMATTER.format(probability);
}
