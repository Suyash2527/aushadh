"use client";

import { useCallback, useState } from "react";
import type { NetworkSource } from "@/hooks/useNetwork";
import type { ApiClientError } from "@/lib/client/api";
import type { Network } from "@/lib/schemas";
import { CsvImport } from "./CsvImport";
import { SimulatedForm } from "./SimulatedForm";
import styles from "./source.module.css";

type Mode = NetworkSource["kind"];

const MODES: { mode: Mode; label: string }[] = [
  { mode: "example", label: "Brief example (A, B, C)" },
  { mode: "simulated", label: "Simulated network" },
  { mode: "csv", label: "Import CSV" },
];

/** Choose the network: the brief example, a simulated network, or an imported CSV. */
export function SourceBar({
  source,
  onSelect,
}: {
  source: NetworkSource;
  onSelect: (source: NetworkSource) => ApiClientError | null;
}) {
  const [mode, setMode] = useState<Mode>(source.kind);
  const loadSource = useCallback(
    (next: NetworkSource) => onSelect(next)?.message ?? null,
    [onSelect],
  );
  const loadCsv = useCallback(
    (network: Network) => void onSelect({ kind: "csv", network }),
    [onSelect],
  );

  const choose = (next: Mode) => {
    setMode(next);
    // The example needs no further input, so it loads at once; the others wait for their panel.
    if (next === "example") onSelect({ kind: "example" });
  };

  return (
    <div className={styles.bar} role="region" aria-label="Data source">
      <fieldset className={styles.choices}>
        <legend className={styles.legend}>Data source</legend>
        <div className={styles.options}>
          {MODES.map((item) => (
            <label key={item.mode} className={styles.option}>
              <input
                type="radio"
                name="source"
                value={item.mode}
                checked={mode === item.mode}
                onChange={() => choose(item.mode)}
              />
              {item.label}
            </label>
          ))}
        </div>
      </fieldset>
      {mode === "simulated" && <SimulatedForm onLoad={loadSource} />}
      {mode === "csv" && <CsvImport onNetwork={loadCsv} />}
    </div>
  );
}
