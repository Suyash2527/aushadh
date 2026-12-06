"use client";

import type { ReactNode } from "react";
import type { TabId } from "@/hooks/useHashTab";
import type { TransfersState } from "@/hooks/useTransfers";
import type { Network, NetworkAnalysis } from "@/lib/schemas";
import { AskSection } from "../ask/AskSection";
import { ExpirySection } from "../expiry/ExpirySection";
import { OrdersSection } from "../orders/OrdersSection";
import { Overview } from "../overview/Overview";
import type { GoTo } from "../shared/targets";
import { TransfersSection } from "../transfers/TransfersSection";
import { tabButtonId, tabPanelId } from "./TabBar";

/** One tab panel; inactive panels stay mounted but hidden, so their state survives a switch. */
function Panel(props: { tab: TabId; active: TabId; children: ReactNode }) {
  return (
    <div
      role="tabpanel"
      id={tabPanelId(props.tab)}
      aria-labelledby={tabButtonId(props.tab)}
      hidden={props.tab !== props.active}
      tabIndex={0}
    >
      {props.children}
    </div>
  );
}

/** The five tab panels, fed from one analysis. */
export function LedgerPanels(props: {
  active: TabId;
  analysis: NetworkAnalysis;
  network: Network;
  transfers: TransfersState;
  budget: { budgetInr: number | null; onBudget: (budgetInr: number | null) => void };
  revision: number;
  goTo: GoTo;
}) {
  const { active, analysis, network, transfers } = props;
  return (
    <>
      <Panel tab="overview" active={active}>
        <Overview
          analysis={analysis}
          routes={network.routes}
          transfers={transfers}
          goTo={props.goTo}
        />
      </Panel>
      <Panel tab="expiry" active={active}>
        <ExpirySection analysis={analysis} />
      </Panel>
      <Panel tab="transfers" active={active}>
        <TransfersSection
          proposals={analysis.proposals}
          asOf={analysis.asOf}
          transfers={transfers}
        />
      </Panel>
      <Panel tab="orders" active={active}>
        <OrdersSection analysis={analysis} {...props.budget} />
      </Panel>
      <Panel tab="ask" active={active}>
        {/* Keyed by source so a new network starts with empty answers and fresh defaults. */}
        <AskSection key={props.revision} network={network} analysis={analysis} />
      </Panel>
    </>
  );
}
