import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Dashboard } from "../../src/components/shell/Dashboard";
import { expectNoAxeViolations, mockApi } from "./helpers";

const cellA = () =>
  screen.getByRole("button", { name: /^District Hospital A, Amoxicillin 500mg:/ });

/** Select a tab by its visible label and wait for its panel to show. */
async function openTab(label: string) {
  const tab = screen.getByRole("tab", { name: new RegExp(`^${label}`) });
  fireEvent.click(tab);
  await waitFor(() => expect(tab.getAttribute("aria-selected")).toBe("true"));
}

/** Render the dashboard and wait for the first analysis to arrive. */
async function renderDashboard(failOnce: string[] = []) {
  const fetchMock = mockApi(failOnce);
  const view = render(<Dashboard />);
  await screen.findByRole("table", { name: /days of stock left/i });
  return { ...view, fetchMock };
}

describe("dashboard", () => {
  it("loads the brief example with one h1, landmarks and a status line", async () => {
    const { container } = await renderDashboard();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("tablist", { name: "Ledger" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Transfers 5 proposed" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Expiry 1 batch to act on" })).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("4 critical · 5 transfers proposed");
    await expectNoAxeViolations(container);
  });

  it("end to end: A / Amoxicillin has about 4 days; approving B to A raises it", async () => {
    const { fetchMock } = await renderDashboard();
    expect(cellA().getAttribute("aria-label")).toMatch(/4\.2 days left, Critical/);

    fireEvent.click(cellA());
    const dialog = screen.getByRole("dialog", { name: "Amoxicillin 500mg at District Hospital A" });
    expect(within(dialog).getByText("4.2 days")).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });

    await openTab("Transfers");
    const card = screen
      .getAllByRole("article")
      .find((el) => /Amoxicillin[\s\S]*CHC B[\s\S]*District Hospital A/.test(el.textContent ?? ""));
    if (card === undefined) throw new Error("B to A card not found");
    fireEvent.click(within(card).getByRole("button", { name: /approve/i }));

    await openTab("Overview");
    expect(cellA().getAttribute("aria-label")).toMatch(/14\.2 days after approved transfer/);
    await waitFor(() => {
      const last = fetchMock.mock.calls.at(-1);
      expect(String(last?.[1]?.body)).toContain(
        '"approvedProposalIds":["TR-MED_X-FAC_B-FAC_A-B-X-1"]',
      );
    });
  });

  it("budget input moves orders between funded and deferred", async () => {
    await renderDashboard();
    await openTab("Orders");
    const summary = () => screen.getByText("Funded orders").closest("dl");
    expect(
      within(summary() as HTMLElement).getByText("Funded orders").nextSibling?.textContent,
    ).toBe("6");
    fireEvent.change(screen.getByLabelText("Budget (₹)"), { target: { value: "15000" } });
    fireEvent.click(screen.getByRole("button", { name: /apply budget/i }));
    await waitFor(() =>
      expect(screen.getByText("Deferred orders").nextSibling?.textContent).toBe("5"),
    );
    expect(screen.getByText("Funded orders").nextSibling?.textContent).toBe("1");
    expect(screen.getByText("Shortfall").nextSibling?.textContent).not.toBe("₹0");

    fireEvent.change(screen.getByLabelText("Budget (₹)"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: /apply budget/i }));
    await waitFor(() =>
      expect(screen.getByText("Deferred orders").nextSibling?.textContent).toBe("0"),
    );
  });

  it("rejects a negative budget inline", async () => {
    await renderDashboard();
    await openTab("Orders");
    fireEvent.change(screen.getByLabelText("Budget (₹)"), { target: { value: "-5" } });
    fireEvent.click(screen.getByRole("button", { name: /apply budget/i }));
    expect(screen.getByRole("alert").textContent).toMatch(/₹0 or more/);
  });

  it("shows an analysis error with a working retry", async () => {
    mockApi(["/api/analyze"]);
    render(<Dashboard />);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/Network analysis failed: Service unavailable/);
    fireEvent.click(within(alert).getByRole("button", { name: /retry/i }));
    await screen.findByRole("table", { name: /days of stock left/i });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("loads a simulated network from seed and counts", async () => {
    await renderDashboard();
    fireEvent.click(screen.getByRole("radio", { name: /simulated network/i }));
    fireEvent.change(screen.getByLabelText(/^Facilities/), { target: { value: "4" } });
    fireEvent.change(screen.getByLabelText(/^Medicines/), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: /load simulated network/i }));
    await waitFor(() => expect(screen.getByRole("rowheader", { name: "Facility 4" })).toBeTruthy());

    fireEvent.change(screen.getByLabelText(/^Facilities/), { target: { value: "99" } });
    fireEvent.click(screen.getByRole("button", { name: /load simulated network/i }));
    expect(screen.getByRole("alert").textContent).toMatch(/out of range/);

    fireEvent.click(screen.getByRole("radio", { name: /brief example/i }));
    await waitFor(() => expect(screen.getByRole("rowheader", { name: "CHC B" })).toBeTruthy());
  });
});
