"use client";

import { type FormEvent, useState } from "react";
import { SIMULATED_MAX_FACILITIES, SIMULATED_MAX_MEDICINES } from "@/lib/constants";
import type { NetworkSource } from "@/hooks/useNetwork";
import shared from "../shared/shared.module.css";
import styles from "./source.module.css";

/** Labelled whole-number input. */
function NumberField(props: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  range?: [number, number];
}) {
  return (
    <label className={styles.field}>
      {props.label}
      <input
        type="number"
        inputMode="numeric"
        min={props.range?.[0]}
        max={props.range?.[1]}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        required
      />
    </label>
  );
}

/** Seed and size inputs for a deterministic simulated network. */
export function SimulatedForm({ onLoad }: { onLoad: (source: NetworkSource) => string | null }) {
  const [seed, setSeed] = useState("1");
  const [facilityCount, setFacilityCount] = useState("8");
  const [medicineCount, setMedicineCount] = useState("6");
  const [message, setMessage] = useState<string | null>(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setMessage(
      onLoad({
        kind: "simulated",
        seed: Number(seed),
        facilityCount: Number(facilityCount),
        medicineCount: Number(medicineCount),
      }),
    );
  };

  return (
    <form className={styles.panel} onSubmit={submit} noValidate aria-label="Simulated network">
      <NumberField label="Seed" value={seed} onChange={setSeed} />
      <NumberField
        label={`Facilities (1–${SIMULATED_MAX_FACILITIES})`}
        value={facilityCount}
        onChange={setFacilityCount}
        range={[1, SIMULATED_MAX_FACILITIES]}
      />
      <NumberField
        label={`Medicines (1–${SIMULATED_MAX_MEDICINES})`}
        value={medicineCount}
        onChange={setMedicineCount}
        range={[1, SIMULATED_MAX_MEDICINES]}
      />
      <button type="submit" className={shared.primary}>
        Load simulated network
      </button>
      {message !== null && (
        <p role="alert" className={styles.errors}>
          {message}
        </p>
      )}
    </form>
  );
}
