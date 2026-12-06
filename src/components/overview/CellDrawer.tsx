"use client";

import { useRef } from "react";
import { useDialogFocus } from "@/hooks/useDialogFocus";
import { formatDate, formatDays } from "@/lib/format";
import type { Batch } from "@/lib/schemas";
import { RiskLabel } from "../shared/Chips";
import { formatPercent, formatSigned, formatUnits } from "../shared/format";
import { Icon } from "../shared/Icon";
import { useLookup } from "../shared/NetworkContext";
import type { AnalysisRow } from "../shared/types";
import { Sparkline } from "./Sparkline";
import styles from "./drawer.module.css";

/** Batches on hand at this facility for this medicine. */
function BatchTable({ batches, unit }: { batches: readonly Batch[]; unit: string }) {
  return (
    <table className={styles.batches}>
      <caption>Batches on hand</caption>
      <thead>
        <tr>
          <th scope="col">Batch</th>
          <th scope="col">Qty ({unit})</th>
          <th scope="col">Expiry</th>
        </tr>
      </thead>
      <tbody>
        {batches.map((batch) => (
          <tr key={batch.batchId}>
            <td>{batch.batchId}</td>
            <td>{formatUnits(batch.qty)}</td>
            <td>{formatDate(batch.expiryDate)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Forecast facts for one row, all read from the analysis and the medicine record. */
function Facts(props: { row: AnalysisRow; leadTimeDays: number | null; unit: string }) {
  const { row, leadTimeDays, unit } = props;
  const facts = [
    ["Days left", formatDays(row.daysLeft)],
    ["Stockout probability", formatPercent(row.probability)],
    ["Forecast rate", `${formatUnits(row.rate)} ${unit}/day`],
    ["Usage trend", `${formatSigned(row.trend)} ${unit}/day per day`],
    ["Lead time", leadTimeDays === null ? "Not recorded" : formatDays(leadTimeDays)],
    ["Usable stock", `${formatUnits(row.usableStock)} ${unit}`],
  ];
  return (
    <dl className={styles.facts}>
      {facts.map(([label, value]) => (
        <div key={label} className={styles.fact}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Modal detail drawer for a stock-matrix cell; Escape closes and focus returns to the cell. */
export function CellDrawer({ row, onClose }: { row: AnalysisRow; onClose: () => void }) {
  const lookup = useLookup();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useDialogFocus(rootRef, onClose);
  const medicine = lookup.medicine(row.medicineId);
  const record = lookup.stock(row.facilityId, row.medicineId);
  const unit = medicine?.unit ?? "units";
  const title = `${lookup.medicineName(row.medicineId)} at ${lookup.facilityName(row.facilityId)}`;

  return (
    <>
      <div className={styles.backdrop} onClick={onClose} aria-hidden="true" />
      <div
        ref={rootRef}
        className={styles.drawer}
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
      >
        <div className={styles.head}>
          <h3 id="drawer-title" className={styles.title}>
            {title}
          </h3>
          <button
            ref={closeRef}
            type="button"
            className={styles.close}
            onClick={onClose}
            aria-label="Close details"
          >
            <Icon name="cross" />
          </button>
        </div>
        <RiskLabel risk={row.risk} />
        {record !== undefined && <Sparkline values={record.dailyUsage} unit={unit} />}
        <Facts row={row} leadTimeDays={medicine?.leadTimeDays ?? null} unit={unit} />
        {record !== undefined && <BatchTable batches={record.batches} unit={unit} />}
      </div>
    </>
  );
}
