import { parseIsoDateMs } from "./dates";

const INR_FORMATTER = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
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

/** Format a day count into a readable duration label. */
export function formatDays(days: number | null): string {
  if (days === null || !Number.isFinite(days)) {
    return "No usage";
  }
  const rounded = Math.round(days * 10) / 10;
  const unit = rounded === 1 ? "day" : "days";
  return `${rounded} ${unit}`;
}
