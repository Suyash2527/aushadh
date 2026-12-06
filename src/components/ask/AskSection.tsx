"use client";

import type { Network, NetworkAnalysis } from "@/lib/schemas";
import { Section } from "../shell/Section";
import { AskBox } from "./AskBox";
import { BriefPanel } from "./BriefPanel";
import { WhatIfBuilder } from "./WhatIfBuilder";
import styles from "./ask.module.css";

/** Ask: AI brief, free-text questions and what-if scenarios, each grounded in the analysis. */
export function AskSection({ network, analysis }: { network: Network; analysis: NetworkAnalysis }) {
  return (
    <Section
      name="ask"
      title="Ask"
      lead="Plain-language briefs and answers, checked against the analysis. Built-in analysis is used when Gemini is unavailable."
    >
      <div className={styles.layout}>
        <BriefPanel network={network} />
        <AskBox network={network} analysis={analysis} />
        <WhatIfBuilder network={network} />
      </div>
    </Section>
  );
}
