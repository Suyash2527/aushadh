"use client";

import { useEffect } from "react";
import { useFocusTarget } from "@/hooks/useFocusTarget";
import { type TabId, useHashTab } from "@/hooks/useHashTab";
import { useNetwork } from "@/hooks/useNetwork";
import { useTransfers } from "@/hooks/useTransfers";
import type { NetworkAnalysis } from "@/lib/schemas";
import { ErrorAlert } from "../shared/ErrorAlert";
import { NetworkProvider } from "../shared/NetworkContext";
import { SourceBar } from "../source/SourceBar";
import { LedgerPanels } from "./LedgerPanels";
import { Masthead } from "./Masthead";
import { TabBar, type TabBadge } from "./TabBar";
import styles from "./shell.module.css";

const NO_PROPOSALS: NetworkAnalysis["proposals"] = [];

/** Count badges for the tabs; every count is a length or total from the analysis. */
function badgesFor(analysis: NetworkAnalysis | null): Partial<Record<TabId, TabBadge>> {
  if (analysis === null) return {};
  return {
    overview: { count: analysis.totals.criticalCount, word: "critical" },
    expiry: {
      count: analysis.expiryActions.length,
      word: analysis.expiryActions.length === 1 ? "batch to act on" : "batches to act on",
    },
    transfers: { count: analysis.proposals.length, word: "proposed" },
    orders: { count: analysis.orders.length, word: "to place" },
  };
}

/** The whole ledger: owns useNetwork, useTransfers and the active tab, and feeds every panel. */
export function Dashboard() {
  const net = useNetwork();
  const transfers = useTransfers(net.analysis?.proposals ?? NO_PROPOSALS);
  const { setApprovedIds } = net;
  const { inboundIds } = transfers;
  const [tab, selectTab] = useHashTab();
  const goTo = useFocusTarget(tab, selectTab);

  // Approved and dispatched transfers are inbound stock, so ordering is re-analysed with them.
  useEffect(() => setApprovedIds(inboundIds), [setApprovedIds, inboundIds]);

  return (
    <NetworkProvider network={net.network}>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Masthead analysis={net.analysis} loading={net.loading} />
      <TabBar active={tab} badges={badgesFor(net.analysis)} onSelect={selectTab} />
      <main id="main" className={`${styles.page} ${styles.main}`} aria-busy={net.loading}>
        <SourceBar source={net.source} onSelect={net.selectSource} />
        {net.error !== null && (
          <ErrorAlert error={net.error} onRetry={net.retry} what="Network analysis" />
        )}
        {net.analysis === null ? (
          <p className={styles.loading}>Reading the network…</p>
        ) : (
          <LedgerPanels
            active={tab}
            analysis={net.analysis}
            network={net.network}
            transfers={transfers}
            budget={{ budgetInr: net.budgetInr, onBudget: net.setBudget }}
            revision={net.revision}
            goTo={goTo}
          />
        )}
      </main>
    </NetworkProvider>
  );
}
