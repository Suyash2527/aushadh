import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { NetworkProvider } from "../../src/components/shared/NetworkContext";
import { TransfersSection } from "../../src/components/transfers/TransfersSection";
import { useTransfers } from "../../src/hooks/useTransfers";
import { exampleAnalysis, exampleNetwork, expectNoAxeViolations } from "./helpers";

/** Transfers section driven by the real useTransfers hook and workflow/approvals.ts. */
function Harness() {
  const transfers = useTransfers(exampleAnalysis.proposals);
  return (
    <NetworkProvider network={exampleNetwork}>
      <TransfersSection
        proposals={exampleAnalysis.proposals}
        asOf={exampleAnalysis.asOf}
        transfers={transfers}
      />
    </NetworkProvider>
  );
}

/** The card for Amoxicillin from CHC B to District Hospital A. */
function bToACard(): HTMLElement {
  const card = screen
    .getAllByRole("article")
    .find(
      (el) =>
        /Amoxicillin/.test(el.textContent ?? "") &&
        /CHC B.*District Hospital A/.test(el.textContent ?? ""),
    );
  if (card === undefined) throw new Error("B to A card not found");
  return card;
}

const auditLog = () => screen.getByRole("list", { name: "Audit log entries" });

describe("transfer workflow", () => {
  it("says the donor is unchanged instead of repeating the same days", () => {
    render(<Harness />);
    const card = bToACard();
    expect(within(card).getByText("No change: these units would have expired")).toBeTruthy();
    expect(card.textContent).not.toMatch(/33\.4 days → 33\.4 days/);
    expect(within(card).getByText("4.2 days → 14.2 days")).toBeTruthy();
    // A donor that gives up usable stock still shows its before and after.
    const insulin = screen
      .getAllByRole("article")
      .find((el) => /Insulin Glargine/.test(el.textContent ?? ""));
    expect(insulin?.textContent).toMatch(/33\.9 days → 23\.3 days/);
  });

  it("approving adds an audit entry by the pharmacist", () => {
    render(<Harness />);
    fireEvent.click(within(bToACard()).getByRole("button", { name: /approve/i }));
    expect(within(bToACard()).getByText("Approved")).toBeTruthy();
    const entries = within(auditLog()).getAllByRole("listitem");
    expect(entries).toHaveLength(1);
    expect(entries[0]?.textContent).toMatch(/Pharmacist · Approved/);
    expect(entries[0]?.textContent).toMatch(/Amoxicillin 500mg, CHC B to District Hospital A/);
  });

  it("rejecting without a reason shows the validation error and records nothing", async () => {
    const { container } = render(<Harness />);
    fireEvent.click(within(bToACard()).getByRole("button", { name: /^reject/i }));
    fireEvent.click(within(bToACard()).getByRole("button", { name: /confirm rejection/i }));
    expect(within(bToACard()).getByRole("alert").textContent).toMatch(/3 to 200 characters/);
    expect(
      within(bToACard()).getByLabelText("Reason for rejecting").getAttribute("aria-invalid"),
    ).toBe("true");
    expect(within(auditLog()).getByText("No decisions recorded yet.")).toBeTruthy();
    await expectNoAxeViolations(container);
  });

  it("rejecting with a reason records it in the audit log", () => {
    render(<Harness />);
    fireEvent.click(within(bToACard()).getByRole("button", { name: /^reject/i }));
    fireEvent.change(within(bToACard()).getByLabelText("Reason for rejecting"), {
      target: { value: "Vehicle unavailable" },
    });
    fireEvent.click(within(bToACard()).getByRole("button", { name: /confirm rejection/i }));
    expect(within(bToACard()).getByText("Rejected")).toBeTruthy();
    expect(within(auditLog()).getByText(/Reason: Vehicle unavailable/)).toBeTruthy();
  });

  it("offers Mark dispatched only after approval", () => {
    render(<Harness />);
    const card = bToACard();
    expect(within(card).queryByRole("button", { name: /mark dispatched/i })).toBeNull();
    fireEvent.click(within(card).getByRole("button", { name: /approve/i }));
    fireEvent.click(within(bToACard()).getByRole("button", { name: /mark dispatched/i }));
    expect(within(bToACard()).getByText("Dispatched")).toBeTruthy();
    expect(within(auditLog()).getAllByRole("listitem")).toHaveLength(2);
  });

  it("prints an approved transfer order with signature lines", async () => {
    const print = vi.fn();
    vi.stubGlobal("print", print);
    const { container } = render(<Harness />);
    fireEvent.click(within(bToACard()).getByRole("button", { name: /approve/i }));
    fireEvent.click(within(bToACard()).getByRole("button", { name: /print transfer order/i }));
    const order = screen.getByRole("article", { name: "Transfer order" });
    expect(within(order).getByText(/Received by/)).toBeTruthy();
    fireEvent.click(within(order).getByRole("button", { name: /^print$/i }));
    expect(print).toHaveBeenCalledOnce();
    expect(document.body.classList.contains("printing-order")).toBe(true);
    window.dispatchEvent(new Event("afterprint"));
    expect(document.body.classList.contains("printing-order")).toBe(false);
    await expectNoAxeViolations(container);
    fireEvent.click(within(order).getByRole("button", { name: /close order/i }));
    expect(screen.queryByRole("article", { name: "Transfer order" })).toBeNull();
  });
});
