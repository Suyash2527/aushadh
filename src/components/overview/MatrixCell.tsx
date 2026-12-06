import { formatDays, formatDaysNumber, formatPercent } from "@/lib/format";
import { RISK_LABEL } from "../shared/format";
import type { AnalysisRow } from "../shared/types";
import styles from "./overview.module.css";

/** Tint by risk with the soft tokens; the risk word is always printed too, never colour alone. */
const TINT = {
  critical: styles.cellCritical,
  warning: styles.cellWarning,
  ok: styles.cellOk,
} as const;

/** Spoken summary of a cell, so the button name carries every figure shown. */
function cellLabel(
  names: { facility: string; medicine: string },
  row: AnalysisRow,
  after?: number,
) {
  const projected = after === undefined ? "" : `, ${formatDays(after)} after approved transfer`;
  return `${names.facility}, ${names.medicine}: ${formatDays(row.daysLeft)} left${projected}, ${
    RISK_LABEL[row.risk]
  }, ${formatPercent(row.probability)} stockout risk`;
}

/** One heat-grid cell: days left, risk word and stockout risk; opens the detail drawer. */
export function MatrixCell({
  row,
  names,
  projected,
  onOpen,
}: {
  row: AnalysisRow;
  names: { facility: string; medicine: string };
  projected: number | undefined;
  onOpen: (rowId: string) => void;
}) {
  return (
    <button
      type="button"
      className={`${styles.cell} ${TINT[row.risk] ?? ""}`}
      aria-label={cellLabel(names, row, projected)}
      onClick={() => onOpen(row.rowId)}
    >
      <span className={styles.days}>
        {formatDaysNumber(row.daysLeft)} <span className={styles.unit}>days</span>
      </span>
      {projected !== undefined && (
        <span className={styles.projected}>→ {formatDaysNumber(projected)} after transfer</span>
      )}
      <span className={styles.riskWord}>{RISK_LABEL[row.risk]}</span>
      <span className={styles.stockout}>{formatPercent(row.probability)} stockout risk</span>
    </button>
  );
}
