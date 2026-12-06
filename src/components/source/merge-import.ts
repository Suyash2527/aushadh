import type { ImportResponse } from "@/lib/ai/schemas";
import type { Network } from "@/lib/schemas";

/** Network with imported batches applied, plus the facility/medicine pairs that had no match. */
export interface MergeResult {
  network: Network;
  unmatched: string[];
}

/**
 * Replace batches in the base network with the imported ones. A CSV carries batches only, not
 * usage history, so a pair the base network does not already track cannot be forecast and is
 * reported back instead of being silently added.
 */
export function mergeImport(base: Network, records: ImportResponse["records"]): MergeResult {
  const imported = new Map(records.map((r) => [`${r.facilityId}|${r.medicineId}`, r.batches]));
  const known = new Set(base.stock.map((s) => `${s.facilityId}|${s.medicineId}`));
  const stock = base.stock.map((record) => {
    const batches = imported.get(`${record.facilityId}|${record.medicineId}`);
    return batches === undefined ? record : { ...record, batches };
  });
  const unmatched = records
    .filter((r) => !known.has(`${r.facilityId}|${r.medicineId}`))
    .map((r) => `${r.facilityId} / ${r.medicineId}`);
  return { network: { ...base, stock }, unmatched };
}
