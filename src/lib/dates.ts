import { MS_PER_DAY } from "./constants";
import { AppError } from "./errors";

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Check whether a string is a valid YYYY-MM-DD calendar date. */
export function isValidIsoDate(value: string): boolean {
  const match = ISO_DATE_PATTERN.exec(value);
  if (match === null) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

/** Parse a YYYY-MM-DD string into UTC epoch milliseconds. */
export function parseIsoDateMs(isoDate: string): number {
  if (!isValidIsoDate(isoDate)) {
    throw new AppError("INVALID_DATE", `Invalid ISO date: ${isoDate}`, {
      isoDate,
    });
  }
  const [yearPart, monthPart, dayPart] = isoDate.split("-");
  return Date.UTC(Number(yearPart), Number(monthPart) - 1, Number(dayPart));
}

/** Compute whole days from startIsoDate to endIsoDate. */
export function diffIsoDays(startIsoDate: string, endIsoDate: string): number {
  const startMs = parseIsoDateMs(startIsoDate);
  const endMs = parseIsoDateMs(endIsoDate);
  return Math.round((endMs - startMs) / MS_PER_DAY);
}

/** Add whole days to an ISO date string and return a YYYY-MM-DD string. */
export function addIsoDays(isoDate: string, days: number): string {
  const baseMs = parseIsoDateMs(isoDate);
  const shifted = new Date(baseMs + Math.trunc(days) * MS_PER_DAY);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(shifted.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
