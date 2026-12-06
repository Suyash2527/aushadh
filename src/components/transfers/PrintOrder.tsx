"use client";

import { useEffect, useRef } from "react";
import { formatDate, formatInr, formatQuantity } from "@/lib/format";
import { formatUnits } from "../shared/format";
import { Icon } from "../shared/Icon";
import type { Lookup } from "../shared/lookup";
import { useLookup } from "../shared/NetworkContext";
import shared from "../shared/shared.module.css";
import type { Proposal } from "../shared/types";
import styles from "./transfers.module.css";

/** Print only the order sheet: the body class switches on the print rules in globals.css. */
function printOrder(): void {
  document.body.classList.add("printing-order");
  const done = () => {
    document.body.classList.remove("printing-order");
    window.removeEventListener("afterprint", done);
  };
  window.addEventListener("afterprint", done);
  window.print();
}

/** Label, value and whether the value is a figure (mono face); names stay in the text face. */
function orderRows(
  proposal: Proposal,
  asOf: string,
  lookup: Lookup,
): Array<[string, string, boolean]> {
  return [
    ["Date", formatDate(asOf), true],
    ["Medicine", lookup.medicineName(proposal.medicineId), false],
    ["Batch", proposal.batchId, true],
    [
      "Quantity",
      formatQuantity(proposal.qty, lookup.medicine(proposal.medicineId)?.unit ?? "unit"),
      true,
    ],
    ["From", lookup.facilityName(proposal.fromId), false],
    ["To", lookup.facilityName(proposal.toId), false],
    ["Transit", `${formatUnits(proposal.transitHours)} hours`, true],
    ["Transport cost", formatInr(proposal.costInr), true],
  ];
}

/** Print-friendly transfer order with signature lines for dispatch and receipt. */
export function PrintOrder(props: { proposal: Proposal; asOf: string; onClose: () => void }) {
  const { proposal } = props;
  const lookup = useLookup();
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  useEffect(() => headingRef.current?.focus(), [proposal.id]);
  const rows = orderRows(proposal, props.asOf, lookup);

  return (
    <article
      className={styles.order}
      data-print-order
      data-transfer-id={proposal.id}
      aria-labelledby="print-order-title"
    >
      <h3 id="print-order-title" ref={headingRef} tabIndex={-1} className={styles.subhead}>
        Transfer order
      </h3>
      <table className={styles.orderTable}>
        <tbody>
          {rows.map(([label, value, isFigure]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td className={isFigure ? styles.mono : undefined}>{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className={styles.signatures}>
        <p className={styles.signLine}>Dispatched by (name, signature, date)</p>
        <p className={styles.signLine}>Received by (name, signature, date)</p>
      </div>
      <div className={`${styles.actions} ${styles.noPrint}`}>
        <button type="button" className={shared.primary} onClick={printOrder}>
          <Icon name="print" /> Print
        </button>
        <button type="button" className={shared.button} onClick={props.onClose}>
          Close order
        </button>
      </div>
    </article>
  );
}
