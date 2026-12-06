import type { Route } from "@/lib/schemas";
import { useLookup } from "../shared/NetworkContext";
import type { WhatIfDraft } from "./what-if-draft";
import styles from "./ask.module.css";

type Update = (patch: Partial<WhatIfDraft>) => void;

/** Labelled select over id/name options. */
function Picker(props: {
  label: string;
  value: string;
  options: readonly { id: string; name: string }[];
  onChange: (id: string) => void;
}) {
  return (
    <label className={styles.field}>
      {props.label}
      <select value={props.value} onChange={(e) => props.onChange(e.target.value)}>
        {props.options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Labelled number input. */
function NumberInput(props: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className={styles.field}>
      {props.label}
      <input type="number" value={props.value} onChange={(e) => props.onChange(e.target.value)} />
    </label>
  );
}

interface FieldProps {
  draft: WhatIfDraft;
  routes: readonly Route[];
  update: Update;
}

/** Medicine picker shared by the demand and lead-time changes. */
function MedicinePicker({ draft, update }: FieldProps) {
  const lookup = useLookup();
  return (
    <Picker
      label="Medicine"
      value={draft.medicineId}
      options={lookup.medicines}
      onChange={(medicineId) => update({ medicineId })}
    />
  );
}

/** Which directed route to close. */
function RouteFields({ draft, routes, update }: FieldProps) {
  const lookup = useLookup();
  const options = routes.map((r, i) => ({
    id: String(i),
    name: `${lookup.facilityName(r.fromId)} → ${lookup.facilityName(r.toId)}`,
  }));
  return (
    <Picker
      label="Route"
      value={draft.routeIndex}
      options={options}
      onChange={(routeIndex) => update({ routeIndex })}
    />
  );
}

/** Facility, medicine and percentage for a demand change. */
function DemandFields(props: FieldProps) {
  const lookup = useLookup();
  const { draft, update } = props;
  return (
    <>
      <Picker
        label="Facility"
        value={draft.facilityId}
        options={lookup.facilities}
        onChange={(facilityId) => update({ facilityId })}
      />
      <MedicinePicker {...props} />
      <NumberInput
        label="Demand change (%)"
        value={draft.percent}
        onChange={(percent) => update({ percent })}
      />
    </>
  );
}

/** The inputs each what-if kind needs. */
export function WhatIfFields(props: FieldProps) {
  if (props.draft.kind === "route_closed") return <RouteFields {...props} />;
  if (props.draft.kind === "demand_change") return <DemandFields {...props} />;
  return (
    <>
      <MedicinePicker {...props} />
      <NumberInput
        label="New lead time (days)"
        value={props.draft.days}
        onChange={(days) => props.update({ days })}
      />
    </>
  );
}
