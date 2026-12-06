"use client";

import { type FormEvent, useState } from "react";
import { useRequest } from "@/hooks/useRequest";
import { postScenario } from "@/lib/client/api";
import type { Network } from "@/lib/schemas";
import { ErrorAlert } from "../shared/ErrorAlert";
import shared from "../shared/shared.module.css";
import { ScenarioResult } from "./ScenarioResult";
import { WhatIfFields } from "./WhatIfFields";
import { type WhatIfDraft, type WhatIfKind, toScenarioChange } from "./what-if-draft";
import styles from "./ask.module.css";

const KINDS: { kind: WhatIfKind; label: string }[] = [
  { kind: "demand_change", label: "Demand change at a facility" },
  { kind: "route_closed", label: "Route closed" },
  { kind: "lead_time_change", label: "Supplier lead time change" },
];

/** Starting values: the first facility, medicine and route of the current network. */
function initialDraft(network: Network): WhatIfDraft {
  return {
    kind: "demand_change",
    facilityId: network.facilities[0]?.id ?? "",
    medicineId: network.medicines[0]?.id ?? "",
    percent: "50",
    routeIndex: "0",
    days: "14",
  };
}

/** What-if builder: describe one change, run postScenario, compare before and after. */
export function WhatIfBuilder({ network }: { network: Network }) {
  const [draft, setDraft] = useState(() => initialDraft(network));
  const [invalid, setInvalid] = useState<string | null>(null);
  const scenario = useRequest(postScenario);
  const update = (patch: Partial<WhatIfDraft>) => setDraft((d) => ({ ...d, ...patch }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const built = toScenarioChange(draft, network.routes);
    setInvalid(built.ok ? null : built.message);
    if (built.ok) void scenario.run({ network, change: built.change });
  };

  return (
    <div className={styles.panel} aria-busy={scenario.loading}>
      <h3 className={styles.subhead}>What if…</h3>
      <form className={styles.form} onSubmit={submit} noValidate>
        <label className={styles.field}>
          Change
          <select
            value={draft.kind}
            onChange={(e) => update({ kind: e.target.value as WhatIfKind })}
          >
            {KINDS.map((k) => (
              <option key={k.kind} value={k.kind}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
        <WhatIfFields draft={draft} routes={network.routes} update={update} />
        <button type="submit" className={shared.primary} disabled={scenario.loading}>
          {scenario.loading ? "Running…" : "Run scenario"}
        </button>
      </form>
      {invalid !== null && (
        <p role="alert" className={styles.error}>
          {invalid}
        </p>
      )}
      {scenario.error !== null && (
        <ErrorAlert error={scenario.error} onRetry={() => void scenario.retry()} what="Scenario" />
      )}
      <div aria-live="polite">
        {scenario.data !== null && <ScenarioResult result={scenario.data} />}
      </div>
    </div>
  );
}
