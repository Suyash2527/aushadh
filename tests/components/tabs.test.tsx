import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Dashboard } from "../../src/components/shell/Dashboard";
import { expectNoAxeViolations, mockApi } from "./helpers";

const tab = (label: string) => screen.getByRole("tab", { name: new RegExp(`^${label}`) });
const selected = () => screen.getByRole("tab", { selected: true });

/** Render the dashboard and wait for the first analysis to fill the table that should show. */
async function renderDashboard(table: RegExp = /days of stock left/i) {
  mockApi();
  const view = render(<Dashboard />);
  await screen.findByRole("table", { name: table });
  return view;
}

/** Press a key on the focused tab and wait until the expected tab is selected and focused. */
async function press(key: string, expected: string) {
  fireEvent.keyDown(document.activeElement as Element, { key });
  await waitFor(() => expect(selected().textContent).toMatch(new RegExp(`^${expected}`)));
  expect(document.activeElement).toBe(selected());
}

describe("ledger tabs", () => {
  it("follows the tabs pattern: arrows, Home and End move focus and selection", async () => {
    await renderDashboard();
    expect(selected().textContent).toMatch(/^Overview/);
    expect(selected().getAttribute("tabindex")).toBe("0");
    expect(tab("Expiry").getAttribute("tabindex")).toBe("-1");
    selected().focus();
    await press("ArrowRight", "Expiry");
    expect(window.location.hash).toBe("#expiry");
    const panel = screen.getByRole("tabpanel", { name: /^Expiry/ });
    expect(panel.id).toBe(selected().getAttribute("aria-controls"));
    await press("End", "Ask");
    await press("ArrowRight", "Overview");
    await press("ArrowLeft", "Ask");
    await press("Home", "Overview");
    fireEvent.keyDown(selected(), { key: "a" });
    expect(selected().textContent).toMatch(/^Overview/);
  });

  it("opens the tab named in the hash and follows later hash changes", async () => {
    window.history.replaceState(null, "", "/#orders");
    await renderDashboard(/funding priority/i);
    expect(selected().textContent).toMatch(/^Orders/);
    expect(screen.queryByRole("table", { name: /days of stock left/i })).toBeNull();
    window.location.hash = "transfers";
    await waitFor(() => expect(selected().textContent).toMatch(/^Transfers/));
    window.location.hash = "nonsense";
    await waitFor(() => expect(selected().textContent).toMatch(/^Overview/));
  });

  it("Act now lists three steps whose buttons open the right tab and focus the item", async () => {
    await renderDashboard();
    const strip = screen.getByRole("region", { name: "Act now" });
    const items = within(strip).getAllByRole("listitem");
    expect(items.map((li) => li.querySelector("span")?.textContent)).toEqual([
      "Approve transfer: 25 vials Insulin Glargine, District Hospital A → CHC B (4 → 14.2 days)",
      "Order 30 strips Amoxicillin 500mg for District Hospital A by 01 Dec 2026",
      "28 strips of Amoxicillin 500mg at CHC B will expire unused: transfer to District Hospital A",
    ]);

    fireEvent.click(within(strip).getByRole("button", { name: "Review transfer" }));
    await waitFor(() => expect(selected().textContent).toMatch(/^Transfers/));
    await waitFor(() => expect(document.activeElement?.tagName).toBe("ARTICLE"));
    expect(document.activeElement?.textContent).toMatch(/Insulin Glargine/);

    fireEvent.click(tab("Overview"));
    fireEvent.click(await screen.findByRole("button", { name: "Open order" }));
    await waitFor(() => expect(document.activeElement?.id).toBe("order-FAC_A-MED_X"));
    expect(selected().textContent).toMatch(/^Orders/);

    fireEvent.click(tab("Overview"));
    fireEvent.click(await screen.findByRole("button", { name: "See batch" }));
    await waitFor(() => expect(document.activeElement?.id).toBe("batch-FAC_B-MED_X-B-X-1"));
  });

  it.each(["Overview", "Expiry", "Transfers", "Orders", "Ask"])(
    "the %s tab has no axe violations",
    async (label) => {
      const { container } = await renderDashboard();
      fireEvent.click(tab(label));
      await waitFor(() => expect(selected().textContent).toMatch(new RegExp(`^${label}`)));
      await expectNoAxeViolations(container);
    },
  );
});
