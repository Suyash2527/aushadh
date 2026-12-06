import { formatUnits } from "../shared/format";

const WIDTH = 240;
const HEIGHT = 48;

/** Map a raw usage series to SVG points; this positions recorded values, it derives none. */
function toPoints(values: readonly number[]): string {
  const peak = Math.max(1, ...values);
  const step = values.length > 1 ? WIDTH / (values.length - 1) : 0;
  return values
    .map((value, i) => `${(i * step).toFixed(1)},${(HEIGHT - (value / peak) * HEIGHT).toFixed(1)}`)
    .join(" ");
}

/** Recorded daily usage as a line, with the values listed for screen readers. */
export function Sparkline({ values, unit }: { values: readonly number[]; unit: string }) {
  const titleId = `spark-${values.length}-${unit}`;
  return (
    <figure>
      <svg
        viewBox={`-2 -2 ${WIDTH + 4} ${HEIGHT + 4}`}
        role="img"
        aria-labelledby={titleId}
        preserveAspectRatio="none"
        style={{ width: "100%", height: "56px" }}
      >
        <title id={titleId}>{`Recorded daily usage over ${values.length} days`}</title>
        <polyline
          points={toPoints(values)}
          // A style, not attributes: SVG presentation attributes cannot resolve var() tokens.
          style={{ fill: "none", stroke: "var(--accent)", strokeWidth: 1.5 }}
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <figcaption className="visually-hidden">
        Daily usage in {unit}, oldest first: {values.map((v) => formatUnits(v)).join(", ")}
      </figcaption>
    </figure>
  );
}
