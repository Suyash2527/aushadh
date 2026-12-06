"use client";

import { useState } from "react";
import { formatDays, formatInr, formatQuantity, formatUnits } from "@/lib/format";
import type { TransferStatus } from "@/lib/workflow/approvals";
import { Chip } from "../shared/Chips";
import { DaysBars, type DaysBarSpec } from "../shared/DaysBars";
import { STATUS_LABEL } from "../shared/format";
import { Icon } from "../shared/Icon";
import { useLookup } from "../shared/NetworkContext";
import { transferTargetId } from "../shared/targets";
import type { Proposal } from "../shared/types";
import { TransferActions, type TransferHandlers } from "./TransferActions";
import styles from "./transfers.module.css";

const STATUS_TONE = {
  pending: "neutral",
  approved: "accent",
  rejected: "critical",
  dispatched: "ok",
} as const;

/** The donor keeps its days left when it only gives units it could not use before expiry. */
const DONOR_UNCHANGED = "No change: these units would have expired";

/** Receiver and donor days-left bars; the receiver's fill grows to "after" once approved. */
function barsFor(proposal: Proposal, status: TransferStatus, names: { to: string; from: string }) {
  const applied = status === "approved" || status === "dispatched";
  const bars: DaysBarSpec[] = [
    {
      label: `${names.to} (receiver)`,
      before: proposal.receiverDaysBefore,
      after: proposal.receiverDaysAfter,
      applied,
      tone: "receiver",
    },
  ];
  const { donorDaysBefore: before, donorDaysAfter: after } = proposal;
  if (before !== null) {
    // Compared as shown, so "33.4 → 33.4" never appears.
    const unchanged = formatDays(before) === formatDays(after);
    bars.push({
      label: `${names.from} (donor)`,
      before,
      after,
      applied,
      tone: "donor",
      ...(unchanged ? { note: DONOR_UNCHANGED } : {}),
    });
  }
  return bars;
}

/** Approved and dispatched cards take the accent border; rejected ones step back. */
function cardClass(status: TransferStatus): string {
  if (status === "approved" || status === "dispatched")
    return `${styles.card} ${styles.cardApproved}`;
  if (status === "rejected") return `${styles.card} ${styles.cardRejected}`;
  return styles.card ?? "";
}

/** Batch, quantity, transit time and cost, as proposed by the analysis. */
function TransferFacts({ proposal }: { proposal: Proposal }) {
  const lookup = useLookup();
  const unit = lookup.medicine(proposal.medicineId)?.unit ?? "units";
  const facts = [
    ["Batch", proposal.batchId],
    ["Qty", formatQuantity(proposal.qty, unit)],
    ["Transit", `${formatUnits(proposal.transitHours)} h`],
    ["Cost", formatInr(proposal.costInr)],
  ];
  return (
    <dl className={styles.facts}>
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Proposal card: route, batch, quantity, transit, cost, days-left bars and workflow actions. */
export function TransferCard(props: {
  proposal: Proposal;
  status: TransferStatus;
  handlers: TransferHandlers;
}) {
  const { proposal, status } = props;
  const lookup = useLookup();
  const [message, setMessage] = useState<string | null>(null);
  const names = {
    from: lookup.facilityName(proposal.fromId),
    to: lookup.facilityName(proposal.toId),
  };
  const headingId = `${proposal.id}-title`;
  const tone = STATUS_TONE[status];

  return (
    <article
      id={transferTargetId(proposal.id)}
      tabIndex={-1}
      className={cardClass(status)}
      aria-labelledby={headingId}
    >
      <div className={styles.cardHead}>
        <h3 id={headingId} className={styles.medicine}>
          {lookup.medicineName(proposal.medicineId)}
        </h3>
        <Chip tone={tone}>{STATUS_LABEL[status]}</Chip>
      </div>
      <p className={styles.route}>
        {names.from} <Icon name="arrow" /> <span className="visually-hidden">to</span> {names.to}
      </p>
      <TransferFacts proposal={proposal} />
      <DaysBars bars={barsFor(proposal, status, names)} />
      <TransferActions
        proposalId={proposal.id}
        status={status}
        handlers={props.handlers}
        onMessage={setMessage}
      />
      {message !== null && (
        <p role="alert" className={styles.fieldError}>
          {message}
        </p>
      )}
    </article>
  );
}
