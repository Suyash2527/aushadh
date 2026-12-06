import { formatInr } from "@/lib/format";
import type { NetworkTotals } from "@/lib/schemas";
import styles from "./orders.module.css";

/** Funded vs deferred spend as one bar; the figures beside it come from the analysis totals. */
export function FundingBar({ totals }: { totals: NetworkTotals }) {
  const required = totals.totalOrderCostInr;
  const deferred = totals.totalDeferredCostInr;
  const funded = Math.max(0, required - deferred);
  const share = required > 0 ? funded / required : 1;
  return (
    <div className={styles.funding}>
      <p className={styles.fundingText}>
        <strong>{formatInr(funded)}</strong> funded of {formatInr(required)} needed
        {deferred > 0 && <span className={styles.short}> · {formatInr(deferred)} deferred</span>}
      </p>
      <span className={styles.fundingTrack} aria-hidden="true">
        <span className={styles.fundingFill} style={{ transform: `scaleX(${share})` }} />
      </span>
    </div>
  );
}
