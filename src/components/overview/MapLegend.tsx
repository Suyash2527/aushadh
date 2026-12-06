import styles from "./diagram.module.css";

const KEYS = [
  { label: "Cold-chain route", line: styles.route },
  { label: "No cold chain", line: styles.routeDashed },
  { label: "Proposed transfer", line: styles.keyArc },
] as const;

/** Small key for the map: a sample stroke beside each meaning. */
export function MapLegend() {
  return (
    <ul className={styles.legend} aria-label="Map key">
      {KEYS.map((key) => (
        <li key={key.label}>
          <svg viewBox="0 0 28 8" width="28" height="8" aria-hidden="true">
            <line x1="1" x2="27" y1="4" y2="4" className={key.line} />
          </svg>
          {key.label}
        </li>
      ))}
    </ul>
  );
}
