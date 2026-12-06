"use client";

import { useRequest } from "@/hooks/useRequest";
import type { BriefResponse } from "@/lib/ai/schemas";
import { postBrief } from "@/lib/client/api";
import { formatDays } from "@/lib/format";
import type { Network } from "@/lib/schemas";
import { SourceBadge } from "../shared/Chips";
import { ErrorAlert } from "../shared/ErrorAlert";
import { asSentence } from "../shared/format";
import { Icon } from "../shared/Icon";
import { useLookup } from "../shared/NetworkContext";
import shared from "../shared/shared.module.css";
import styles from "./ask.module.css";

/** Causes, affected items and actions from a generated brief. */
function BriefBody({ brief }: { brief: BriefResponse }) {
  const lookup = useLookup();
  return (
    <>
      <p className={styles.headline}>{brief.headline}</p>
      <div className={styles.columns}>
        <div>
          <h4 className={styles.label}>Causes</h4>
          <ul className={styles.list}>
            {brief.causes.map((cause) => (
              <li key={cause}>{cause}</li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className={styles.label}>Affected</h4>
          <ul className={styles.list}>
            {brief.affected.map((item) => (
              <li key={`${item.facilityId}|${item.medicineId}`}>
                {lookup.medicineName(item.medicineId)} at {lookup.facilityName(item.facilityId)}:{" "}
                {formatDays(item.daysLeft)} left
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className={styles.label}>Actions</h4>
          <ul className={styles.list}>
            {brief.actions.map((item) => (
              <li key={item.action}>
                <strong>{asSentence(item.action)}</strong> {asSentence(item.why)}{" "}
                {asSentence(item.impact)}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}

/** Generate a situation brief with postBrief; shows its source as a badge. */
export function BriefPanel({ network }: { network: Network }) {
  const brief = useRequest(postBrief);
  return (
    <div className={styles.panel} aria-busy={brief.loading}>
      <div className={styles.panelHead}>
        <h3 className={styles.subhead}>Situation brief</h3>
        {brief.data !== null && <SourceBadge source={brief.data.source} />}
      </div>
      <button
        type="button"
        className={shared.primary}
        onClick={() => void brief.run({ network })}
        disabled={brief.loading}
      >
        <Icon name="spark" /> {brief.loading ? "Generating…" : "Generate brief"}
      </button>
      {brief.error !== null && (
        <ErrorAlert error={brief.error} onRetry={() => void brief.retry()} what="Brief" />
      )}
      <div aria-live="polite">{brief.data !== null && <BriefBody brief={brief.data} />}</div>
    </div>
  );
}
