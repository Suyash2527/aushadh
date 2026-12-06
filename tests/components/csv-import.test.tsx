import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Dashboard } from "../../src/components/shell/Dashboard";
import { mergeImport } from "../../src/components/source/merge-import";
import { exampleNetwork, expectNoAxeViolations, mockApi } from "./helpers";

const CSV = [
  "facility_id,medicine_id,batch_id,qty,expiry_date",
  "FAC_A,MED_X,A-X-9,200,2027-08-01",
  "FAC_A,MED_Y,A-Y-9,not-a-number,2027-08-01",
  "FAC_C,MED_Z,C-Z-9,10,2027-02-30",
  "FAC_Q,MED_X,Q-X-1,5,2027-08-01",
].join("\n");

/** Choose "Import CSV" and upload the given text as a file. */
async function upload(text: string) {
  fireEvent.click(screen.getByRole("radio", { name: /import csv/i }));
  const input = screen.getByLabelText("Inventory CSV");
  fireEvent.change(input, {
    target: { files: [new File([text], "stock.csv", { type: "text/csv" })] },
  });
}

describe("CSV import", () => {
  it("lists row errors from the server and applies the valid rows", async () => {
    mockApi();
    const { container } = render(<Dashboard />);
    await screen.findByRole("table", { name: /days of stock left/i });
    await upload(CSV);
    const list = await screen.findByRole("list", { name: "CSV row errors" });
    const items = within(list)
      .getAllByRole("listitem")
      .map((li) => li.textContent);
    expect(items.some((t) => t?.startsWith("Row 3:"))).toBe(true);
    expect(items.some((t) => t?.startsWith("Row 4:"))).toBe(true);
    expect(items).toContain("Not in the network, skipped: FAC_Q / MED_X");
    await waitFor(() =>
      expect(
        screen
          .getByRole("button", { name: /^District Hospital A, Amoxicillin 500mg:/ })
          .getAttribute("aria-label"),
      ).not.toMatch(/4\.2 days left/),
    );
    await expectNoAxeViolations(container);
  });

  it("shows an import failure with a retry that succeeds", async () => {
    mockApi(["/api/import"]);
    render(<Dashboard />);
    await screen.findByRole("table", { name: /days of stock left/i });
    await upload(CSV);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/CSV import failed/);
    fireEvent.click(within(alert).getByRole("button", { name: /retry/i }));
    await screen.findByRole("list", { name: "CSV row errors" });
  });

  it("merge keeps usage history and reports unknown pairs", () => {
    const merged = mergeImport(exampleNetwork, [
      { facilityId: "FAC_B", medicineId: "MED_Y", batches: [] },
      { facilityId: "FAC_Z", medicineId: "MED_Y", batches: [] },
    ]);
    const record = merged.network.stock.find(
      (s) => s.facilityId === "FAC_B" && s.medicineId === "MED_Y",
    );
    expect(record?.batches).toEqual([]);
    expect(record?.dailyUsage.length).toBe(30);
    expect(merged.unmatched).toEqual(["FAC_Z / MED_Y"]);
  });
});
