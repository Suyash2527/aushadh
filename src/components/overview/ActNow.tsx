import type { NetworkAnalysis } from "@/lib/schemas";
import type { TransferStatus } from "@/lib/workflow/approvals";
import shared from "../shared/shared.module.css";
import { useLookup } from "../shared/NetworkContext";
import type { GoTo } from "../shared/targets";
import { actNow } from "./act-now";
import styles from "./overview.module.css";

/** The three most urgent steps; each button opens the right tab and focuses that item. */
export function ActNow(props: {
  analysis: NetworkAnalysis;
  statusOf: (id: string) => TransferStatus;
  goTo: GoTo;
}) {
  const lookup = useLookup();
  const items = actNow(props.analysis, lookup, props.statusOf);
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="act-now-title" className={styles.actNow}>
      <h3 id="act-now-title" className={styles.actTitle}>
        Act now
      </h3>
      <ol className={styles.actList}>
        {items.map((item) => (
          <li key={item.key} className={styles.actItem}>
            <span id={`act-${item.key}`}>{item.text}</span>
            <button
              type="button"
              className={shared.button}
              aria-describedby={`act-${item.key}`}
              onClick={() => props.goTo(item.tab, item.targetId)}
            >
              {item.button}
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
