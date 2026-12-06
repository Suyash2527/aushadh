import type { Facility, Medicine, Network, StockRecord } from "@/lib/schemas";

/** Name and record lookups over one network snapshot. */
export interface Lookup {
  facilities: readonly Facility[];
  medicines: readonly Medicine[];
  facilityName: (id: string) => string;
  medicineName: (id: string) => string;
  medicine: (id: string) => Medicine | undefined;
  stock: (facilityId: string, medicineId: string) => StockRecord | undefined;
}

/** Index a network by id so components print names, never raw ids. */
export function buildLookup(network: Network): Lookup {
  const facilities = new Map(network.facilities.map((f) => [f.id, f]));
  const medicines = new Map(network.medicines.map((m) => [m.id, m]));
  const stock = new Map(network.stock.map((s) => [`${s.facilityId}|${s.medicineId}`, s]));
  return {
    facilities: network.facilities,
    medicines: network.medicines,
    // Unknown ids fall back to the id itself so a mismatch stays visible instead of blank.
    facilityName: (id) => facilities.get(id)?.name ?? id,
    medicineName: (id) => medicines.get(id)?.name ?? id,
    medicine: (id) => medicines.get(id),
    stock: (facilityId, medicineId) => stock.get(`${facilityId}|${medicineId}`),
  };
}
