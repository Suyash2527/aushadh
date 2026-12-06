"use client";

import { type FormEvent, useId, useState } from "react";
import { REJECTION_REASON_MAX_LENGTH } from "@/lib/constants";
import shared from "../shared/shared.module.css";
import styles from "./transfers.module.css";

/** Inline rejection reason; the workflow's own validation message is shown when it refuses. */
export function RejectForm({
  onReject,
  onCancel,
}: {
  onReject: (reason: string) => string | null;
  onCancel: () => void;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const fieldId = useId();
  const errorId = `${fieldId}-error`;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setError(onReject(reason));
  };

  return (
    <form className={styles.reject} onSubmit={submit} noValidate>
      <label htmlFor={fieldId}>Reason for rejecting</label>
      <textarea
        id={fieldId}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        aria-invalid={error !== null}
        aria-describedby={error === null ? undefined : errorId}
        autoFocus
      />
      <span className={styles.counter} aria-hidden="true">
        {reason.trim().length}/{REJECTION_REASON_MAX_LENGTH}
      </span>
      {error !== null && (
        <p id={errorId} className={styles.fieldError} role="alert">
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <button type="submit" className={shared.button}>
          Confirm rejection
        </button>
        <button type="button" className={shared.button} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
