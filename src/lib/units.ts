// Float noise from day-by-day FEFO (20.000000000000004) must not tip a count to the next unit.
const TOLERANCE = 1e-6;

/** Units are indivisible: a part strip cannot be dispensed, so usable stock rounds down. */
export function wholeUsableUnits(units: number): number {
  return Math.max(0, Math.floor(units + TOLERANCE));
}

/** A part strip that expires still wastes the strip, so units expiring unused round up. */
export function wholeExpiringUnits(units: number): number {
  return Math.max(0, Math.ceil(units - TOLERANCE));
}
