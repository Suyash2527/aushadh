import type { ScenarioResponse } from "@/lib/ai/schemas";
import { formatInr } from "@/lib/format";
import type { NetworkTotals } from "@/lib/schemas";
import { SourceBadge } from "../shared/Chips";
import { formatUnits } from "../shared/format";
import styles from "./ask.module.css";

/** Key totals to compare, each printed exactly as the before/after analyses report it. */
const ROWS: { label: string; show: (t: NetworkTotals) => string }[] = [
  { label: "Critical items", show: (t) => String(t.criticalCount) },
  { label: "Warning items", show: (t) => String(t.warningCount) },
  { label: "Units expiring unused", show: (t) => formatUnits(t.unitsAtRiskOfExpiry) },
  { label: "Units saved by transfers", show: (t) => formatUnits(t.unitsSavedByProposals) },
  { label: "Order cost", show: (t) => formatInr(t.totalOrderCostInr) },
  { label: "Deferred cost", show: (t) => formatInr(t.totalDeferredCostInr) },
];

/** Before and after key numbers side by side, with the explanation of what changed. */
export function ScenarioResult({ result }: { result: ScenarioResponse }) {
  const { explanation } = result;
  return (
    <>
      <table className={styles.compare}>
        <caption>Network before and after the change</caption>
        <thead>
          <tr>
            <th scope="col">Measure</th>
            <th scope="col">Before</th>
            <th scope="col">After</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              <td>{row.show(result.before.totals)}</td>
              <td>{row.show(result.after.totals)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div>
        <p className={styles.answer}>{explanation.summary}</p>
        {explanation.keyChanges.length > 0 && (
          <ul className={styles.list}>
            {explanation.keyChanges.map((change) => (
              <li key={change}>{change}</li>
            ))}
          </ul>
        )}
        <p className={styles.answer}>
          <strong>Recommendation:</strong> {explanation.recommendation}
        </p>
      </div>
      <SourceBadge source={explanation.source} />
    </>
  );
}
