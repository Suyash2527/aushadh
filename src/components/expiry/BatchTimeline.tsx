import { diffIsoDays } from "@/lib/dates";
import { formatDate } from "@/lib/format";
import { Chip } from "../shared/Chips";
import { ACTION_LABEL, formatUnits } from "../shared/format";
import { useLookup } from "../shared/NetworkContext";
import { batchTargetId } from "../shared/targets";
import type { ExpiryActionRow } from "../shared/types";
import styles from "./expiry.module.css";

/** One batch row ready to draw. */
export interface TimelineBatch {
  facilityId: string;
  medicineId: string;
  batchId: string;
  qty: number;
  expiryDate: string;
  action: ExpiryActionRow | undefined;
}

/**
 * Bar from the network date to the expiry date. The share of the batch that expires unused is
 * drawn as a critical segment at the end; decorative, because the row states both figures.
 */
function ExpiryBar(props: { days: number; scaleDays: number; qty: number; unused: number }) {
  const width = Math.max(0, Math.min(1, props.days / props.scaleDays)) * 100;
  const unusedShare = props.qty > 0 ? Math.min(1, props.unused / props.qty) : 0;
  const lost = width * unusedShare;
  return (
    <svg
      className={styles.timeline}
      viewBox="0 0 100 12"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <line x1="0" x2="100" y1="6" y2="6" className={styles.axis} />
      <rect x="0" y="2" width={width - lost} height="8" className={styles.bar} />
      {lost > 0 && (
        <rect x={width - lost} y="2" width={lost} height="8" className={styles.barLost} />
      )}
    </svg>
  );
}

/** Suggested action as a labelled chip, naming the receiving facility for transfers. */
function ActionCell({ action }: { action: ExpiryActionRow | undefined }) {
  const lookup = useLookup();
  if (action === undefined) return <span className={styles.note}>None needed</span>;
  const target =
    action.targetFacilityId === undefined
      ? ""
      : ` to ${lookup.facilityName(action.targetFacilityId)}`;
  return (
    <Chip tone={action.action === "return_to_supplier" ? "warning" : "accent"}>
      {ACTION_LABEL[action.action]}
      {target}
    </Chip>
  );
}

/** One batch: quantity, expiry, bar, units expiring unused and the suggested action. */
function BatchRow(props: { batch: TimelineBatch; asOf: string; scaleDays: number }) {
  const lookup = useLookup();
  const { batch } = props;
  const days = diffIsoDays(props.asOf, batch.expiryDate);
  const unused = batch.action?.unitsExpiringUnused ?? 0;
  return (
    <tr
      id={batchTargetId(batch.facilityId, batch.medicineId, batch.batchId)}
      tabIndex={-1}
      className={unused > 0 ? styles.flagged : undefined}
    >
      <th scope="row">{lookup.medicineName(batch.medicineId)}</th>
      <td className={styles.num}>{batch.batchId}</td>
      <td className={styles.num}>{formatUnits(batch.qty)}</td>
      <td className={styles.num}>{days < 0 ? "Expired" : formatDate(batch.expiryDate)}</td>
      <td>
        <ExpiryBar days={days} scaleDays={props.scaleDays} qty={batch.qty} unused={unused} />
      </td>
      <td className={styles.num}>{unused > 0 ? formatUnits(unused) : "–"}</td>
      <td>
        <ActionCell action={batch.action} />
      </td>
    </tr>
  );
}

/** Table of batches; bars share one time scale across the whole tab. */
export function BatchTable(props: {
  caption: string;
  batches: readonly TimelineBatch[];
  asOf: string;
  scaleDays: number;
  id?: string;
}) {
  return (
    <div className={styles.scroller} id={props.id}>
      <table className={styles.table}>
        <caption>{props.caption}</caption>
        <thead>
          <tr>
            <th scope="col">Medicine</th>
            <th scope="col">Batch</th>
            <th scope="col">Qty</th>
            <th scope="col">Expiry</th>
            <th scope="col">Time to expiry</th>
            <th scope="col">Expiring unused</th>
            <th scope="col">Action</th>
          </tr>
        </thead>
        <tbody>
          {props.batches.map((batch) => (
            <BatchRow
              key={`${batch.medicineId}-${batch.batchId}`}
              batch={batch}
              asOf={props.asOf}
              scaleDays={props.scaleDays}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
