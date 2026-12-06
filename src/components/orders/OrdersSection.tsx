"use client";

import { formatInr } from "@/lib/format";
import type { NetworkAnalysis } from "@/lib/schemas";
import { Section } from "../shell/Section";
import { BudgetControl } from "./BudgetControl";
import { FundingBar } from "./FundingBar";
import { OrdersTable } from "./OrdersTable";
import styles from "./orders.module.css";

/** Funded and deferred counts with the analysis' own cost totals. */
function BudgetSummary({ analysis }: { analysis: NetworkAnalysis }) {
  const funded = analysis.orders.filter((o) => o.status === "funded").length;
  const deferred = analysis.orders.length - funded;
  const shortfall = analysis.totals.totalDeferredCostInr;
  return (
    <dl className={styles.summary} aria-live="polite">
      <div>
        <dt>Funded orders</dt>
        <dd>{funded}</dd>
      </div>
      <div>
        <dt>Deferred orders</dt>
        <dd>{deferred}</dd>
      </div>
      <div>
        <dt>Total required</dt>
        <dd>{formatInr(analysis.totals.totalOrderCostInr)}</dd>
      </div>
      <div>
        <dt>Shortfall</dt>
        <dd className={shortfall > 0 ? styles.short : undefined}>{formatInr(shortfall)}</dd>
      </div>
    </dl>
  );
}

/** Orders: the procurement table, a rupee budget, and funded vs deferred with the shortfall. */
export function OrdersSection({
  analysis,
  budgetInr,
  onBudget,
}: {
  analysis: NetworkAnalysis;
  budgetInr: number | null;
  onBudget: (budgetInr: number | null) => void;
}) {
  return (
    <Section
      name="orders"
      title="Orders"
      lead="What to buy and by when. Approved transfers already count as stock on the way."
    >
      <div className={styles.layout}>
        <BudgetControl budgetInr={budgetInr} onBudget={onBudget} />
        <BudgetSummary analysis={analysis} />
        <FundingBar totals={analysis.totals} />
        {analysis.orders.length === 0 ? (
          <p className={styles.empty}>No orders needed for this network.</p>
        ) : (
          <OrdersTable orders={analysis.orders} />
        )}
      </div>
    </Section>
  );
}
