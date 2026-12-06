import type { Network } from "../schemas";

/** Display names for the ids in an analysis, so AI text never shows FAC_B or MED_X. */
export interface NameBook {
  facility: (id: string) => string;
  medicine: (id: string) => string;
  /** Dispensing unit of a medicine ("strip", "vial"); "unit" when the medicine is unknown. */
  unit: (medicineId: string) => string;
}

/** Index a network's facility and medicine names by id. */
export function buildNameBook(network: Network): NameBook {
  const facilities = new Map(network.facilities.map((f) => [f.id, f.name]));
  const medicines = new Map(network.medicines.map((m) => [m.id, m]));
  return {
    // Unknown ids fall back to the id itself so a mismatch stays visible instead of blank.
    facility: (id) => facilities.get(id) ?? id,
    medicine: (id) => medicines.get(id)?.name ?? id,
    unit: (id) => medicines.get(id)?.unit ?? "unit",
  };
}
