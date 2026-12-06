import { formatDate } from "@/lib/format";
import type { NetworkAnalysis } from "@/lib/schemas";
import styles from "./shell.module.css";

/** One-line ledger status; every count comes straight from the analysis. */
function statusLine(analysis: NetworkAnalysis): string {
  const transfers = analysis.proposals.length;
  return `${analysis.totals.criticalCount} critical · ${transfers} ${
    transfers === 1 ? "transfer" : "transfers"
  } proposed`;
}

/** Page header: name, network date and a live status line announced on every re-analysis. */
export function Masthead({
  analysis,
  loading,
}: {
  analysis: NetworkAnalysis | null;
  loading: boolean;
}) {
  return (
    <header className={styles.masthead}>
      <div className={`${styles.page} ${styles.mastGrid}`}>
        <div className={styles.brand}>
          <h1 className={styles.title}>Aushadh</h1>
          <p className={styles.subtitle}>
            District medicine ledger: stock, expiry, transfers and orders
          </p>
        </div>
        <div className={styles.ledgerMeta}>
          <p className={styles.label}>
            {analysis === null
              ? "Network date pending"
              : `Network as of ${formatDate(analysis.asOf)}`}
          </p>
          <p className={styles.status} role="status" aria-live="polite">
            {loading || analysis === null ? "Updating analysis…" : statusLine(analysis)}
          </p>
        </div>
      </div>
    </header>
  );
}
