"use client";

import { type FormEvent, useState } from "react";
import shared from "../shared/shared.module.css";
import styles from "./orders.module.css";

/** Parse the field: empty means no limit; anything else must be a non-negative rupee amount. */
function parseBudget(value: string): { ok: true; budget: number | null } | { ok: false } {
  const trimmed = value.trim();
  if (trimmed === "") return { ok: true, budget: null };
  const amount = Number(trimmed);
  return Number.isFinite(amount) && amount >= 0 ? { ok: true, budget: amount } : { ok: false };
}

/** Rupee budget input; applying it re-runs the analysis, which decides funded vs deferred. */
export function BudgetControl({
  budgetInr,
  onBudget,
}: {
  budgetInr: number | null;
  onBudget: (budgetInr: number | null) => void;
}) {
  const [value, setValue] = useState(budgetInr === null ? "" : String(budgetInr));
  const [error, setError] = useState<string | null>(null);
  const [applied, setApplied] = useState(budgetInr);
  // A new data source clears the budget upstream; mirror that into the field.
  if (applied !== budgetInr) {
    setApplied(budgetInr);
    setValue(budgetInr === null ? "" : String(budgetInr));
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = parseBudget(value);
    setError(parsed.ok ? null : "Enter a budget of ₹0 or more, or leave it empty for no limit.");
    if (parsed.ok) onBudget(parsed.budget);
  };

  return (
    <form className={styles.budget} onSubmit={submit} noValidate aria-label="Order budget">
      <label className={styles.field}>
        Budget (₹)
        <input
          type="number"
          inputMode="numeric"
          min={0}
          step={100}
          placeholder="No limit"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          aria-invalid={error !== null}
        />
      </label>
      <button type="submit" className={shared.primary}>
        Apply budget
      </button>
      {error !== null && (
        <p role="alert" className={styles.short}>
          {error}
        </p>
      )}
    </form>
  );
}
