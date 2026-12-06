import type { ApiClientError } from "@/lib/client/api";
import { Icon } from "./Icon";
import styles from "./shared.module.css";

/** Request failure shown as role="alert" with a retry button. */
export function ErrorAlert({
  error,
  onRetry,
  what,
}: {
  error: ApiClientError;
  onRetry: () => void;
  what: string;
}) {
  return (
    <div role="alert" className={styles.alert}>
      <Icon name="alert" />
      <p>
        {what} failed: {error.message}
      </p>
      <button type="button" className={styles.button} onClick={onRetry}>
        <Icon name="refresh" />
        Retry
      </button>
    </div>
  );
}
