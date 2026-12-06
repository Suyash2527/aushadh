import type { CSSProperties } from "react";
import type { Facility, Medicine } from "@/lib/schemas";
import { useLookup } from "../shared/NetworkContext";
import type { AnalysisRow } from "../shared/types";
import { MatrixCell } from "./MatrixCell";
import { cellKey } from "./projected-days";
import styles from "./overview.module.css";

interface CellSources {
  byKey: ReadonlyMap<string, AnalysisRow>;
  projected: ReadonlyMap<string, number>;
  onOpen: (rowId: string) => void;
}

/** One facility row; --row drives the 40 ms load stagger. */
function MatrixRow({
  facility,
  index,
  medicines,
  cells,
}: {
  facility: Facility;
  index: number;
  medicines: readonly Medicine[];
  cells: CellSources;
}) {
  return (
    <tr className={styles.row} style={{ "--row": index } as CSSProperties}>
      <th scope="row">{facility.name}</th>
      {medicines.map((medicine) => {
        const key = cellKey(facility.id, medicine.id);
        const row = cells.byKey.get(key);
        return (
          <td key={medicine.id}>
            {row === undefined ? (
              <span className={styles.empty}>Not stocked</span>
            ) : (
              <MatrixCell
                row={row}
                names={{ facility: facility.name, medicine: medicine.name }}
                projected={cells.projected.get(key)}
                onOpen={cells.onOpen}
              />
            )}
          </td>
        );
      })}
    </tr>
  );
}

/** Facilities × medicines table; rows fill in one after another on load. */
export function StockMatrix({
  rows,
  projected,
  onOpen,
}: {
  rows: readonly AnalysisRow[];
  projected: ReadonlyMap<string, number>;
  onOpen: (rowId: string) => void;
}) {
  const lookup = useLookup();
  const byKey = new Map(rows.map((row) => [cellKey(row.facilityId, row.medicineId), row]));
  return (
    <div className={styles.scroller} tabIndex={0} role="region" aria-label="Stock matrix">
      <table className={styles.matrix}>
        <caption>
          Days of stock left per facility and medicine, with risk and stockout probability. Select a
          cell for usage, forecast and batches.
        </caption>
        <thead>
          <tr>
            <th scope="col" className={styles.colHead}>
              Facility
            </th>
            {lookup.medicines.map((medicine) => (
              <th key={medicine.id} scope="col">
                {medicine.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lookup.facilities.map((facility, index) => (
            <MatrixRow
              key={facility.id}
              facility={facility}
              index={index}
              medicines={lookup.medicines}
              cells={{ byKey, projected, onOpen }}
            />
          ))}
        </tbody>
      </table>
    </div>
  );
}
