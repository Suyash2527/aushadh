"use client";

import { useMemo, useState } from "react";
import type { TransfersState } from "@/hooks/useTransfers";
import type { NetworkAnalysis, Route } from "@/lib/schemas";
import { Section } from "../shell/Section";
import type { GoTo } from "../shared/targets";
import { ActNow } from "./ActNow";
import { CellDrawer } from "./CellDrawer";
import { KpiTiles } from "./KpiTiles";
import { NetworkDiagram } from "./NetworkDiagram";
import { StockMatrix } from "./StockMatrix";
import { projectedDays } from "./projected-days";
import styles from "./overview.module.css";

/** Overview: what to do now, headline figures, the heat grid beside the network map. */
export function Overview({
  analysis,
  routes,
  transfers,
  goTo,
}: {
  analysis: NetworkAnalysis;
  routes: readonly Route[];
  transfers: TransfersState;
  goTo: GoTo;
}) {
  const [openRowId, setOpenRowId] = useState<string | null>(null);
  const { statusOf } = transfers;
  const projected = useMemo(
    () => projectedDays(analysis.proposals, statusOf),
    [analysis.proposals, statusOf],
  );
  const openRow = analysis.rows.find((row) => row.rowId === openRowId);

  return (
    <Section
      name="overview"
      title="Overview"
      lead="Where stock runs short, what will expire, and how facilities connect."
    >
      <ActNow analysis={analysis} statusOf={statusOf} goTo={goTo} />
      <KpiTiles totals={analysis.totals} />
      <div className={styles.split}>
        <div className={styles.panel}>
          <h3 className={styles.subhead}>Stock by facility</h3>
          <StockMatrix rows={analysis.rows} projected={projected} onOpen={setOpenRowId} />
        </div>
        <div className={styles.panel}>
          <h3 className={styles.subhead}>Network map</h3>
          <NetworkDiagram proposals={analysis.proposals} statusOf={statusOf} routes={routes} />
        </div>
      </div>
      {openRow !== undefined && <CellDrawer row={openRow} onClose={() => setOpenRowId(null)} />}
    </Section>
  );
}
