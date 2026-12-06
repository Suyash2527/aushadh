"use client";

import { useId, useState } from "react";
import type { Facility } from "@/lib/schemas";
import shared from "../shared/shared.module.css";
import { BatchTable, type TimelineBatch } from "./BatchTimeline";
import styles from "./expiry.module.css";

/** "Show 3 batches with no action needed" / "Hide …". */
function toggleLabel(open: boolean, count: number): string {
  const noun = count === 1 ? "batch" : "batches";
  return `${open ? "Hide" : "Show"} ${count} ${noun} with no action needed`;
}

/** One facility: batches that need action first, the rest folded behind one toggle. */
export function FacilityBatches(props: {
  facility: Facility;
  batches: readonly TimelineBatch[];
  asOf: string;
  scaleDays: number;
}) {
  const [open, setOpen] = useState(false);
  const restId = useId();
  const flagged = props.batches.filter((b) => b.action !== undefined);
  const rest = props.batches.filter((b) => b.action === undefined);
  const scale = { asOf: props.asOf, scaleDays: props.scaleDays };

  return (
    <div className={styles.facility}>
      <h3 className={styles.facilityName}>{props.facility.name}</h3>
      {flagged.length > 0 ? (
        <BatchTable
          caption={`${props.facility.name}: batches that need action`}
          batches={flagged}
          {...scale}
        />
      ) : (
        <p className={styles.note}>No batch here needs action.</p>
      )}
      {rest.length > 0 && (
        <>
          <button
            type="button"
            className={shared.button}
            aria-expanded={open}
            aria-controls={restId}
            onClick={() => setOpen((v) => !v)}
          >
            {toggleLabel(open, rest.length)}
          </button>
          {/* Always rendered so aria-controls points at a real element; hidden while folded. */}
          <div id={restId} hidden={!open}>
            <BatchTable
              caption={`${props.facility.name}: batches with no action needed`}
              batches={rest}
              {...scale}
            />
          </div>
        </>
      )}
    </div>
  );
}
