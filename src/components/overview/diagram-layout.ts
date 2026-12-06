import type { Facility, Route } from "@/lib/schemas";

/** Node radius in SVG units; arcs stop at this distance so arrowheads stay visible. */
export const NODE_R = 12;
const PILL_H = 22;
// SVG text cannot be measured before layout; Plex Sans at 12px averages about this per character.
const CHAR_W = 6.9;
const PILL_PAD = 9;
const GAP = 6;
const MARGIN = 6;

/** A point on the canvas. */
export interface Point {
  x: number;
  y: number;
}

/** A facility's node and the pill holding its name (top-left corner and size). */
export interface PlacedFacility extends Point {
  id: string;
  name: string;
  pill: { x: number; y: number; w: number; h: number } | null;
}

/** Distance from a w×h box's centre to its edge along the unit direction (dx, dy). */
function halfExtent(w: number, h: number, dx: number, dy: number): number {
  const alongX = Math.abs(dx) < 1e-6 ? Infinity : w / 2 / Math.abs(dx);
  const alongY = Math.abs(dy) < 1e-6 ? Infinity : h / 2 / Math.abs(dy);
  return Math.min(alongX, alongY);
}

/** Name pill pushed outward from the circle's centre, so it sits outside every route line. */
function pillFor(name: string, node: Point, dir: Point): PlacedFacility["pill"] {
  const w = name.length * CHAR_W + 2 * PILL_PAD;
  const reach = NODE_R + GAP + halfExtent(w, PILL_H, dir.x, dir.y);
  const cx = node.x + dir.x * reach;
  const cy = node.y + dir.y * reach;
  return { x: cx - w / 2, y: cy - PILL_H / 2, w, h: PILL_H };
}

/** Bounds of nodes and pills, so the viewBox fits the drawing with no empty band. */
function fitViewBox(placed: readonly PlacedFacility[]): string {
  const xs = placed.flatMap((p) => [
    p.x - NODE_R,
    p.x + NODE_R,
    ...(p.pill === null ? [] : [p.pill.x, p.pill.x + p.pill.w]),
  ]);
  const ys = placed.flatMap((p) => [
    p.y - NODE_R,
    p.y + NODE_R,
    ...(p.pill === null ? [] : [p.pill.y, p.pill.y + p.pill.h]),
  ]);
  const minX = Math.min(...xs) - MARGIN;
  const minY = Math.min(...ys) - MARGIN;
  const width = Math.max(...xs) + MARGIN - minX;
  const height = Math.max(...ys) + MARGIN - minY;
  return [minX, minY, width, height].map((n) => n.toFixed(1)).join(" ");
}

/** Place facilities evenly on a circle, first at the top; pure geometry, no supply data. */
export function layoutFacilities(
  facilities: readonly Facility[],
  withLabels: boolean,
): { placed: PlacedFacility[]; viewBox: string } {
  const count = Math.max(1, facilities.length);
  const radius = count === 1 ? 0 : Math.max(120, count * 18);
  const placed = facilities.map((facility, i) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / count;
    const dir = { x: Math.cos(angle), y: Math.sin(angle) };
    const node = { x: radius * dir.x, y: radius * dir.y };
    const pill = withLabels ? pillFor(facility.name, node, dir) : null;
    return { id: facility.id, name: facility.name, ...node, pill };
  });
  return { placed, viewBox: fitViewBox(placed) };
}

/** One undirected link drawn once, dashed if either direction lacks cold chain. */
export interface RouteLink {
  key: string;
  aId: string;
  bId: string;
  hasColdChain: boolean;
}

/** Collapse directed routes into undirected links for drawing. */
export function routeLinks(routes: readonly Route[]): RouteLink[] {
  const links = new Map<string, RouteLink>();
  for (const route of routes) {
    const [aId, bId] = [route.fromId, route.toId].sort() as [string, string];
    const key = `${aId}|${bId}`;
    const existing = links.get(key);
    links.set(key, {
      key,
      aId,
      bId,
      hasColdChain: route.hasColdChain && (existing?.hasColdChain ?? true),
    });
  }
  return [...links.values()];
}

/** Move `from` toward `to` by `distance`. */
function stepToward(from: Point, to: Point, distance: number): Point {
  const len = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  return {
    x: from.x + ((to.x - from.x) / len) * distance,
    y: from.y + ((to.y - from.y) / len) * distance,
  };
}

/** Curved donor→receiver arc, bowed to one side so both directions stay apart, plus its midpoint. */
export function arcGeometry(from: Point, to: Point): { d: string; mid: Point } {
  const bow = 0.22;
  const c = {
    x: (from.x + to.x) / 2 - (to.y - from.y) * bow,
    y: (from.y + to.y) / 2 + (to.x - from.x) * bow,
  };
  const start = stepToward(from, c, NODE_R + 2);
  const end = stepToward(to, c, NODE_R + 4);
  const f = (p: Point) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
  const mid = {
    x: 0.25 * start.x + 0.5 * c.x + 0.25 * end.x,
    y: 0.25 * start.y + 0.5 * c.y + 0.25 * end.y,
  };
  return { d: `M ${f(start)} Q ${f(c)} ${f(end)}`, mid };
}
