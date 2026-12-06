import { formatInr } from "@/lib/format";
import type { NetworkTotals } from "@/lib/schemas";
import { formatUnits } from "../shared/format";
import styles from "./overview.module.css";

interface Tile {
  label: string;
  value: string;
  note: string;
  critical?: boolean;
}

/** Four tiles whose values are the analysis totals, unchanged. */
function tiles(totals: NetworkTotals): Tile[] {
  return [
    {
      label: "Critical items",
      value: String(totals.criticalCount),
      note: `${totals.warningCount} more on warning`,
      critical: totals.criticalCount > 0,
    },
    {
      label: "Units expiring unused",
      value: formatUnits(totals.unitsAtRiskOfExpiry),
      note: "Will pass expiry before they are dispensed",
    },
    {
      label: "Units saved by transfers",
      value: formatUnits(totals.unitsSavedByProposals),
      note: "If every proposed transfer goes ahead",
    },
    {
      label: "Order cost",
      value: formatInr(totals.totalOrderCostInr),
      note:
        totals.totalDeferredCostInr > 0
          ? `${formatInr(totals.totalDeferredCostInr)} deferred by budget`
          : "All orders funded",
    },
  ];
}

/** Headline figures for the network. */
export function KpiTiles({ totals }: { totals: NetworkTotals }) {
  return (
    <dl className={styles.kpis}>
      {tiles(totals).map((tile) => (
        <div key={tile.label} className={styles.kpi}>
          <dt className={styles.kpiLabel}>{tile.label}</dt>
          <dd className={`${styles.kpiValue} ${tile.critical === true ? styles.kpiCritical : ""}`}>
            {tile.value}
          </dd>
          <dd className={styles.kpiNote}>{tile.note}</dd>
        </div>
      ))}
    </dl>
  );
}
