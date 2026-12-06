import { type ScenarioChange, ScenarioChangeSchema } from "@/lib/ai/schemas";
import type { Route } from "@/lib/schemas";

/** Kinds of what-if change the builder offers. */
export type WhatIfKind = ScenarioChange["kind"];

/** Form values for the what-if builder, kept as text until submitted. */
export interface WhatIfDraft {
  kind: WhatIfKind;
  facilityId: string;
  medicineId: string;
  percent: string;
  routeIndex: string;
  days: string;
}

/** Turn the draft into a ScenarioChange, validated by the same schema the API uses. */
export function toScenarioChange(
  draft: WhatIfDraft,
  routes: readonly Route[],
): { ok: true; change: ScenarioChange } | { ok: false; message: string } {
  const route = routes[Number(draft.routeIndex)];
  const candidate =
    draft.kind === "demand_change"
      ? {
          kind: draft.kind,
          facilityId: draft.facilityId,
          medicineId: draft.medicineId,
          percent: Number(draft.percent),
        }
      : draft.kind === "route_closed"
        ? { kind: draft.kind, fromId: route?.fromId ?? "", toId: route?.toId ?? "" }
        : { kind: draft.kind, medicineId: draft.medicineId, days: Number(draft.days) };
  const parsed = ScenarioChangeSchema.safeParse(candidate);
  if (parsed.success) return { ok: true, change: parsed.data };
  return {
    ok: false,
    message:
      draft.kind === "demand_change"
        ? "Demand change must be between −90% and +300%."
        : draft.kind === "route_closed"
          ? "Choose a route to close."
          : "Lead time must be between 0 and 60 days.",
  };
}
