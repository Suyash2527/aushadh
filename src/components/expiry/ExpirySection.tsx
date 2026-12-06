"use client";

import { diffIsoDays } from "@/lib/dates";
import type { NetworkAnalysis } from "@/lib/schemas";
import { formatUnits } from "../shared/format";
import { type Lookup } from "../shared/lookup";
import { useLookup } from "../shared/NetworkContext";
import { Section } from "../shell/Section";
import type { TimelineBatch } from "./BatchTimeline";
import { FacilityBatches } from "./FacilityBatches";
import styles from "./expiry.module.css";

/** Beyond this many facilities only those with an expiry action are listed, to keep it readable. */
const FULL_LIST_LIMIT = 12;

/** Gather each facility's batches with its expiry action, soonest expiry first. */
function groupBatches(lookup: Lookup, analysis: NetworkAnalysis): Map<string, TimelineBatch[]> {
  const actions = new Map(
    analysis.expiryActions.map((a) => [`${a.facilityId}|${a.medicineId}|${a.batchId}`, a]),
  );
  const groups = new Map<string, TimelineBatch[]>();
  for (const facility of lookup.facilities) {
    const batches = lookup.medicines.flatMap((medicine) =>
      (lookup.stock(facility.id, medicine.id)?.batches ?? []).map((batch) => ({
        facilityId: facility.id,
        medicineId: medicine.id,
        batchId: batch.batchId,
        qty: batch.qty,
        expiryDate: batch.expiryDate,
        action: actions.get(`${facility.id}|${medicine.id}|${batch.batchId}`),
      })),
    );
    batches.sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
    groups.set(facility.id, batches);
  }
  return groups;
}

/** "1 batch will expire before use · 28 units"; both figures come from the analysis. */
function headline(analysis: NetworkAnalysis): string {
  const count = analysis.expiryActions.length;
  if (count === 0) return "No batch will expire before use";
  const batches = count === 1 ? "1 batch will" : `${count} batches will`;
  return `${batches} expire before use · ${formatUnits(analysis.totals.unitsAtRiskOfExpiry)} units`;
}

/** Expiry: batches that need action first, per facility; the rest fold away. */
export function ExpirySection({ analysis }: { analysis: NetworkAnalysis }) {
  const lookup = useLookup();
  const groups = groupBatches(lookup, analysis);
  const flagged = new Set(analysis.expiryActions.map((a) => a.facilityId));
  const showAll = lookup.facilities.length <= FULL_LIST_LIMIT;
  const facilities = lookup.facilities
    .filter((f) => showAll || flagged.has(f.id))
    .sort((a, b) => Number(flagged.has(b.id)) - Number(flagged.has(a.id)));
  const scaleDays = Math.max(
    1,
    ...[...groups.values()].flat().map((b) => diffIsoDays(analysis.asOf, b.expiryDate)),
  );

  return (
    <Section
      name="expiry"
      title="Expiry"
      lead="Each bar runs from today to a batch's expiry date; the red end is the part that will expire unused."
    >
      <p className={styles.summary}>{headline(analysis)}</p>
      {!showAll && (
        <p className={styles.note}>
          Showing the {facilities.length} facilities with an expiry action out of{" "}
          {lookup.facilities.length}.
        </p>
      )}
      {facilities.map((facility) => (
        <FacilityBatches
          key={facility.id}
          facility={facility}
          batches={groups.get(facility.id) ?? []}
          asOf={analysis.asOf}
          scaleDays={scaleDays}
        />
      ))}
    </Section>
  );
}
