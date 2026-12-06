import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AskSection } from "../../src/components/ask/AskSection";
import { ExpirySection } from "../../src/components/expiry/ExpirySection";
import { OrdersSection } from "../../src/components/orders/OrdersSection";
import { Overview } from "../../src/components/overview/Overview";
import { TransfersSection } from "../../src/components/transfers/TransfersSection";
import { SourceBar } from "../../src/components/source/SourceBar";
import type { TransfersState } from "../../src/hooks/useTransfers";
import {
  exampleAnalysis,
  exampleNetwork,
  expectNoAxeViolations,
  renderWithNetwork,
} from "./helpers";

const idleTransfers: TransfersState = {
  statusOf: () => "pending",
  auditLog: [],
  inboundIds: [],
  approve: () => null,
  reject: () => null,
  dispatch: () => null,
};

describe("sections render from a NetworkAnalysis fixture", () => {
  it("overview shows KPI totals, the matrix and the network diagram", async () => {
    const { container } = renderWithNetwork(
      <Overview
        analysis={exampleAnalysis}
        routes={exampleNetwork.routes}
        transfers={idleTransfers}
        goTo={() => undefined}
      />,
    );
    expect(screen.getByText("Critical items").nextSibling?.textContent).toBe(
      String(exampleAnalysis.totals.criticalCount),
    );
    expect(screen.getByRole("table", { name: /days of stock left/i })).toBeTruthy();
    expect(screen.getByRole("img", { name: /facility network: 3 facilities/i })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /stockout risk$/i })).toHaveLength(9);
    // The stockout risk is printed in words, not only spoken.
    expect(screen.getAllByText("100% stockout risk").length).toBeGreaterThan(0);
    expect(screen.queryByText(/^p \d/)).toBeNull();
    await expectNoAxeViolations(container);
  });

  it("overview drawer opens from a cell, closes on Escape and returns focus", async () => {
    const { container } = renderWithNetwork(
      <Overview
        analysis={exampleAnalysis}
        routes={exampleNetwork.routes}
        transfers={idleTransfers}
        goTo={() => undefined}
      />,
    );
    const cell = screen.getByRole("button", { name: /^CHC B, Insulin Glargine/ });
    cell.focus();
    fireEvent.click(cell);
    const dialog = screen.getByRole("dialog", { name: "Insulin Glargine at CHC B" });
    expect(within(dialog).getByText("Lead time")).toBeTruthy();
    expect(within(dialog).getByRole("table", { name: "Batches on hand" })).toBeTruthy();
    await expectNoAxeViolations(container);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(cell);
  });

  it("overview drawer keeps Tab inside the dialog", () => {
    renderWithNetwork(
      <Overview
        analysis={exampleAnalysis}
        routes={exampleNetwork.routes}
        transfers={idleTransfers}
        goTo={() => undefined}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /^PHC C, ORS Sachet/ }));
    const close = screen.getByRole("button", { name: "Close details" });
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(document, { key: "Tab" });
    expect(document.activeElement).toBe(close);
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(close);
    fireEvent.click(close);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("expiry lists the batch that needs action first, in whole units", async () => {
    const { container } = renderWithNetwork(<ExpirySection analysis={exampleAnalysis} />);
    expect(screen.getByText("1 batch will expire before use · 28 units")).toBeTruthy();
    const table = screen.getByRole("table", { name: "CHC B: batches that need action" });
    const row = within(table).getByText("B-X-1").closest("tr");
    expect(row?.textContent).toMatch(/Transfer to District Hospital A/);
    expect(row?.textContent).toMatch(/28/);
    expect(row?.textContent).not.toMatch(/27\.4/);
    await expectNoAxeViolations(container);
  });

  it("expiry folds batches with no action behind one toggle per facility", async () => {
    const { container } = renderWithNetwork(<ExpirySection analysis={exampleAnalysis} />);
    // Facilities with flagged batches come first, so CHC B's toggle is the first of three.
    const toggles = screen.getAllByRole("button", {
      name: /^Show 3 batches with no action needed/,
    });
    expect(toggles).toHaveLength(3);
    const toggle = toggles[0] as HTMLElement;
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(
      screen.queryByRole("table", { name: "CHC B: batches with no action needed" }),
    ).toBeNull();
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(toggle.textContent).toMatch(/^Hide/);
    expect(
      screen.getByRole("table", { name: "CHC B: batches with no action needed" }),
    ).toBeTruthy();
    expect(screen.getAllByText("No batch here needs action.")).toHaveLength(2);
    await expectNoAxeViolations(container);
  });

  it("transfers lists every proposal with before and after days", async () => {
    const { container } = renderWithNetwork(
      <TransfersSection
        proposals={exampleAnalysis.proposals}
        asOf={exampleAnalysis.asOf}
        transfers={idleTransfers}
      />,
    );
    expect(screen.getAllByRole("article")).toHaveLength(exampleAnalysis.proposals.length);
    expect(
      screen.getByText("5 proposed · ₹2,150 transit cost · 26 units saved from expiry"),
    ).toBeTruthy();
    expect(screen.getByText("No decisions recorded yet.")).toBeTruthy();
    await expectNoAxeViolations(container);
  });

  it("orders shows a captioned table with funded status", async () => {
    const { container } = renderWithNetwork(
      <OrdersSection analysis={exampleAnalysis} budgetInr={null} onBudget={() => undefined} />,
    );
    const table = screen.getByRole("table", { name: /funding priority/i });
    expect(within(table).getAllByRole("row")).toHaveLength(exampleAnalysis.orders.length + 1);
    expect(within(table).getAllByText("Funded")).toHaveLength(exampleAnalysis.orders.length);
    expect(screen.getByText(/funded of ₹30,190 needed/)).toBeTruthy();
    await expectNoAxeViolations(container);
  });

  it("ask and the source bar render accessibly", async () => {
    const { container } = renderWithNetwork(
      <>
        <SourceBar source={{ kind: "example" }} onSelect={() => null} />
        <AskSection network={exampleNetwork} analysis={exampleAnalysis} />
      </>,
    );
    expect(screen.getByRole("button", { name: /generate brief/i })).toBeTruthy();
    expect(screen.getByRole("radio", { name: /brief example/i })).toHaveProperty("checked", true);
    await expectNoAxeViolations(container);
  });
});
