import type { ReactNode } from "react";
import type { AiSource } from "./types";
import { RISK_LABEL } from "./format";
import styles from "./shared.module.css";

/** Risk tier as colour plus a text label, so colour is never the only signal. */
export function RiskLabel({ risk }: { risk: keyof typeof RISK_LABEL }) {
  return (
    <span className={`${styles.chip} ${styles[risk]}`}>
      <span className={styles.dot} aria-hidden="true" />
      {RISK_LABEL[risk]}
    </span>
  );
}

/** Small labelled chip in one of the palette tones. */
export function Chip({
  tone,
  children,
}: {
  tone: "critical" | "warning" | "ok" | "neutral" | "accent";
  children: ReactNode;
}) {
  return <span className={`${styles.chip} ${styles[tone]}`}>{children}</span>;
}

/** Says whether an AI answer came from Gemini or the deterministic built-in analysis. */
export function SourceBadge({ source }: { source: AiSource }) {
  return (
    <Chip tone={source === "gemini" ? "accent" : "neutral"}>
      {source === "gemini" ? "Gemini" : "Built-in analysis"}
    </Chip>
  );
}
