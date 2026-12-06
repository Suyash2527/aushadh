import type { AuditEntry } from "@/lib/workflow/approvals";
import { AUDIT_LABEL } from "../shared/format";
import { useLookup } from "../shared/NetworkContext";
import type { Proposal } from "../shared/types";
import styles from "./transfers.module.css";

const TIME = new Intl.DateTimeFormat("en-IN", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

/** Every approval decision in order: time, actor, action, transfer and reason. */
export function AuditLog({
  entries,
  proposals,
}: {
  entries: readonly AuditEntry[];
  proposals: readonly Proposal[];
}) {
  const lookup = useLookup();
  const byId = new Map(proposals.map((p) => [p.id, p]));
  const describe = (id: string) => {
    const p = byId.get(id);
    return p === undefined
      ? "A transfer from an earlier analysis"
      : `${lookup.medicineName(p.medicineId)}, ${lookup.facilityName(p.fromId)} to ${lookup.facilityName(p.toId)}`;
  };

  return (
    <div>
      <h3 className={styles.subhead}>Audit log</h3>
      <ol className={styles.audit} aria-live="polite" aria-label="Audit log entries">
        {entries.length === 0 && <li className={styles.empty}>No decisions recorded yet.</li>}
        {entries.map((entry, index) => (
          <li key={`${entry.at}-${index}`} className={styles.auditEntry}>
            <time className={styles.mono} dateTime={entry.at}>
              {TIME.format(new Date(entry.at))}
            </time>
            <span>
              {entry.actor} · {AUDIT_LABEL[entry.action]}
            </span>
            <span>
              {describe(entry.proposalId)}
              {entry.reason === undefined ? "" : `. Reason: ${entry.reason}`}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
