"use client";

import { useMemo, useState } from "react";
import type { TransfersState } from "@/hooks/useTransfers";
import { formatInr } from "@/lib/format";
import { formatUnits } from "../shared/format";
import { Section } from "../shell/Section";
import type { Proposal } from "../shared/types";
import { AuditLog } from "./AuditLog";
import { PrintOrder } from "./PrintOrder";
import { TransferCard } from "./TransferCard";
import type { TransferHandlers } from "./TransferActions";
import styles from "./transfers.module.css";

/**
 * "5 proposed · ₹2,150 transit cost · 26 units saved from expiry", summed from the analysis.
 * No total quantity: strips, vials and sachets cannot be added together.
 */
function summaryLine(proposals: readonly Proposal[]): string {
  const cost = proposals.reduce((sum, p) => sum + p.costInr, 0);
  const saved = proposals.reduce((sum, p) => sum + p.unitsSavedFromExpiry, 0);
  return [
    `${proposals.length} proposed`,
    `${formatInr(cost)} transit cost`,
    `${formatUnits(saved)} units saved from expiry`,
  ].join(" · ");
}

/** Transfers: proposal cards with approve / reject / dispatch, the print view and the audit log. */
export function TransfersSection({
  proposals,
  asOf,
  transfers,
}: {
  proposals: readonly Proposal[];
  asOf: string;
  transfers: TransfersState;
}) {
  const [printId, setPrintId] = useState<string | null>(null);
  const { approve, reject, dispatch } = transfers;
  const handlers = useMemo<TransferHandlers>(
    () => ({ approve, reject, dispatch, print: setPrintId }),
    [approve, reject, dispatch],
  );
  const printing = proposals.find((p) => p.id === printId);

  return (
    <Section
      name="transfers"
      title="Transfers"
      lead="Move stock that would expire or sit idle to where it is about to run out."
    >
      <div className={styles.layout}>
        {proposals.length > 0 && <p className={styles.summary}>{summaryLine(proposals)}</p>}
        {proposals.length === 0 ? (
          <p className={styles.empty}>No transfers proposed for this network.</p>
        ) : (
          <div className={styles.cards}>
            {proposals.map((proposal) => (
              <TransferCard
                key={proposal.id}
                proposal={proposal}
                status={transfers.statusOf(proposal.id)}
                handlers={handlers}
              />
            ))}
          </div>
        )}
        {printing !== undefined && (
          <PrintOrder proposal={printing} asOf={asOf} onClose={() => setPrintId(null)} />
        )}
        <AuditLog entries={transfers.auditLog} proposals={proposals} />
      </div>
    </Section>
  );
}
