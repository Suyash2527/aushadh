import { formatQuantity } from "@/lib/format";
import type { Route } from "@/lib/schemas";
import type { TransferStatus } from "@/lib/workflow/approvals";
import { useLookup } from "../shared/NetworkContext";
import type { Proposal } from "../shared/types";
import { DiagramTable } from "./DiagramTable";
import { MapLegend } from "./MapLegend";
import {
  NODE_R,
  type PlacedFacility,
  type RouteLink,
  arcGeometry,
  layoutFacilities,
  routeLinks,
} from "./diagram-layout";
import styles from "./diagram.module.css";

/** Facility labels crowd past this count, so larger networks rely on the data table. */
const LABEL_LIMIT = 12;

type Places = ReadonlyMap<string, PlacedFacility>;

/** Route lines; a dashed line means the route has no cold chain. */
function Links({ links, places }: { links: readonly RouteLink[]; places: Places }) {
  return links.map((link) => {
    const a = places.get(link.aId);
    const b = places.get(link.bId);
    if (a === undefined || b === undefined) return null;
    const className = link.hasColdChain ? styles.route : styles.routeDashed;
    return <line key={link.key} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={className} />;
  });
}

/** Transfer arcs with their quantity; keyed by status so an approval replays the arc-in. */
function Arcs(props: {
  proposals: readonly Proposal[];
  places: Places;
  statusOf: (id: string) => TransferStatus;
}) {
  const lookup = useLookup();
  return props.proposals.map((proposal) => {
    const from = props.places.get(proposal.fromId);
    const to = props.places.get(proposal.toId);
    const status = props.statusOf(proposal.id);
    if (from === undefined || to === undefined || status === "rejected") return null;
    const arc = arcGeometry(from, to);
    const unit = lookup.medicine(proposal.medicineId)?.unit ?? "unit";
    return (
      <g
        key={`${proposal.id}-${status}`}
        className={status === "pending" ? styles.arcProposed : styles.arcApproved}
      >
        <path d={arc.d} className={styles.arc} markerEnd="url(#map-arrow)" />
        <text
          x={arc.mid.x}
          y={arc.mid.y}
          textAnchor="middle"
          dominantBaseline="middle"
          className={styles.qty}
        >
          {formatQuantity(proposal.qty, unit)}
        </text>
      </g>
    );
  });
}

/** Facility nodes with their names in pills outside the lines. */
function Nodes({ placed }: { placed: readonly PlacedFacility[] }) {
  return placed.map((p) => (
    <g key={p.id}>
      <circle cx={p.x} cy={p.y} r={NODE_R} className={styles.node} />
      {p.pill !== null && (
        <>
          <rect
            x={p.pill.x}
            y={p.pill.y}
            width={p.pill.w}
            height={p.pill.h}
            rx={p.pill.h / 2}
            className={styles.pill}
          />
          <text
            x={p.pill.x + p.pill.w / 2}
            y={p.pill.y + p.pill.h / 2}
            textAnchor="middle"
            dominantBaseline="central"
            className={styles.nodeLabel}
          >
            {p.name}
          </text>
        </>
      )}
    </g>
  ));
}

/** Facility network: nodes, routes (dashed without cold chain) and transfer arcs with quantities. */
export function NetworkDiagram(props: {
  proposals: readonly Proposal[];
  statusOf: (id: string) => TransferStatus;
  routes: readonly Route[];
}) {
  const { facilities } = useLookup();
  const { placed, viewBox } = layoutFacilities(facilities, facilities.length <= LABEL_LIMIT);
  const places = new Map(placed.map((p) => [p.id, p]));
  const links = routeLinks(props.routes);
  const uncooled = links.filter((l) => !l.hasColdChain).length;
  const routes = `${links.length} routes (${uncooled} without cold chain)`;
  const summary = `${facilities.length} facilities, ${routes}, ${props.proposals.length} proposed transfers.`;

  return (
    <figure className={styles.diagram}>
      <svg viewBox={viewBox} role="img" aria-label={`Facility network: ${summary}`}>
        <defs>
          <marker
            id="map-arrow"
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto"
          >
            <path d="M0 0 L10 5 L0 10 z" className={styles.arrowHead} />
          </marker>
        </defs>
        <Links links={links} places={places} />
        <Arcs proposals={props.proposals} places={places} statusOf={props.statusOf} />
        <Nodes placed={placed} />
      </svg>
      <figcaption className={styles.caption}>
        <MapLegend />
      </figcaption>
      <DiagramTable proposals={props.proposals} statusOf={props.statusOf} />
    </figure>
  );
}
