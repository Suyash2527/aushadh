"use client";

import { type ChangeEvent, useCallback, useState } from "react";
import { readFileText, useCsvImport } from "@/hooks/useCsvImport";
import type { ImportResponse } from "@/lib/ai/schemas";
import { createDefaultScenario } from "@/lib/data/scenario";
import type { Network } from "@/lib/schemas";
import { ErrorAlert } from "../shared/ErrorAlert";
import { mergeImport } from "./merge-import";
import styles from "./source.module.css";

/** Row errors from the server plus pairs the network could not place. */
function ImportProblems({ result, unmatched }: { result: ImportResponse; unmatched: string[] }) {
  if (result.errors.length === 0 && unmatched.length === 0) return null;
  return (
    <div className={styles.errors}>
      <p>
        {result.errors.length} {result.errors.length === 1 ? "row" : "rows"} rejected
      </p>
      <ul aria-label="CSV row errors">
        {result.errors.map((err) => (
          <li key={`${err.row}-${err.message}`}>
            Row {err.row}: {err.message}
          </li>
        ))}
        {unmatched.map((pair) => (
          <li key={pair}>Not in the network, skipped: {pair}</li>
        ))}
      </ul>
    </div>
  );
}

/** File input that imports batches via postImportCsv onto the brief example's facilities. */
export function CsvImport({ onNetwork }: { onNetwork: (network: Network) => void }) {
  const [unmatched, setUnmatched] = useState<string[]>([]);
  const onResult = useCallback(
    (result: ImportResponse) => {
      // Usage history comes from the brief example; the CSV supplies current batches only.
      const merged = mergeImport(createDefaultScenario(), result.records);
      setUnmatched(merged.unmatched);
      if (result.records.length > 0) onNetwork(merged.network);
    },
    [onNetwork],
  );
  const csv = useCsvImport(onResult);

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file !== undefined) await csv.importText(await readFileText(file));
  };

  return (
    <div className={styles.panel} aria-busy={csv.loading}>
      <label className={styles.field}>
        Inventory CSV
        <input className={styles.file} type="file" accept=".csv,text/csv" onChange={onFile} />
      </label>
      <p className={styles.hint}>
        Columns: facility_id, medicine_id, batch_id, qty, expiry_date. Batches replace those of the
        brief example&apos;s facilities.
      </p>
      {csv.loading && <p className={styles.hint}>Importing…</p>}
      {csv.error !== null && (
        <ErrorAlert error={csv.error} onRetry={() => void csv.retry()} what="CSV import" />
      )}
      {csv.result !== null && <ImportProblems result={csv.result} unmatched={unmatched} />}
    </div>
  );
}
