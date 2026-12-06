import { formatDays } from "@/lib/format";
import styles from "./shared.module.css";

/** One labelled days-left bar with the analysis' before and after values. */
export interface DaysBarSpec {
  label: string;
  before: number | null;
  after: number | null;
  /** Once the transfer is approved the receiver fill grows from `before` to `after`. */
  applied: boolean;
  /** Receivers grow in accent green; donors stay neutral so the eye goes to who is helped. */
  tone: "receiver" | "donor";
  /** Replaces the "before → after" figures when they would only repeat the same number. */
  note?: string;
}

/** Fraction of the shared scale; bars only position values that come from the analysis. */
function fraction(days: number | null, scale: number): number {
  if (days === null || scale <= 0) return 0;
  return Math.min(1, days / scale);
}

/** Track with a neutral "before" fill and, for receivers, an accent fill out to "after". */
function Track({ bar, scale }: { bar: DaysBarSpec; scale: number }) {
  const before = fraction(bar.before, scale);
  const after = fraction(bar.after, scale);
  const grows = bar.tone === "receiver";
  return (
    <span className={styles.track} aria-hidden="true">
      {grows && (
        <span
          className={styles.fillGain}
          style={{ transform: `scaleX(${bar.applied ? after : before})` }}
        />
      )}
      <span className={styles.fill} style={{ transform: `scaleX(${before})` }} />
      {bar.note === undefined && !(grows && bar.applied) && (
        <span className={styles.marker} style={{ transform: `translateX(${after * 100}cqw)` }} />
      )}
    </span>
  );
}

/** Before/after days-left bars on a common scale; fills move with transform only. */
export function DaysBars({ bars }: { bars: readonly DaysBarSpec[] }) {
  const scale = Math.max(1, ...bars.flatMap((b) => [b.before ?? 0, b.after ?? 0]));
  return (
    <div className={styles.bars}>
      {bars.map((bar) => (
        <div key={bar.label} className={styles.barRow}>
          <span>{bar.label}</span>
          <Track bar={bar} scale={scale} />
          <span className={bar.note === undefined ? styles.figure : styles.barNote}>
            {bar.note ?? `${formatDays(bar.before)} → ${formatDays(bar.after)}`}
          </span>
        </div>
      ))}
    </div>
  );
}
