import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AskSection } from "../../src/components/ask/AskSection";
import { toScenarioChange } from "../../src/components/ask/what-if-draft";
import {
  exampleAnalysis,
  exampleNetwork,
  expectNoAxeViolations,
  mockApi,
  renderWithNetwork,
} from "./helpers";

const panel = (name: string) =>
  screen.getByRole("heading", { name }).closest("div[aria-busy]") as HTMLElement;

describe("Ask section", () => {
  it("brief shows its content and the source badge", async () => {
    mockApi();
    const { container } = renderWithNetwork(
      <AskSection network={exampleNetwork} analysis={exampleAnalysis} />,
    );
    fireEvent.click(screen.getByRole("button", { name: /generate brief/i }));
    expect(await screen.findByText(/runs out in about 4 days/)).toBeTruthy();
    const brief = panel("Situation brief");
    expect(within(brief).getByText("Built-in analysis")).toBeTruthy();
    expect(
      within(brief).getByText(/Amoxicillin 500mg at District Hospital A: 4.2 days left/),
    ).toBeTruthy();
    expect(brief.getAttribute("aria-busy")).toBe("false");
    await expectNoAxeViolations(container);
  });

  it("brief error shows an alert and retry recovers", async () => {
    mockApi(["/api/brief"]);
    renderWithNetwork(<AskSection network={exampleNetwork} analysis={exampleAnalysis} />);
    fireEvent.click(screen.getByRole("button", { name: /generate brief/i }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/Brief failed: Service unavailable/);
    fireEvent.click(within(alert).getByRole("button", { name: /retry/i }));
    expect(await screen.findByText(/runs out in about 4 days/)).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("ask builds a conversation: each question, then its answer and source", async () => {
    mockApi();
    const { container } = renderWithNetwork(
      <AskSection network={exampleNetwork} analysis={exampleAnalysis} />,
    );
    fireEvent.change(screen.getByLabelText("Question"), {
      target: { value: "Who runs out first?" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^ask$/i }));
    const conversation = screen.getByRole("list", { name: "Conversation" });
    expect(within(conversation).getByText("Who runs out first?")).toBeTruthy();
    expect(
      await within(conversation).findByText(/runs out of Amoxicillin 500mg first/),
    ).toBeTruthy();
    expect(within(conversation).getByText("Gemini")).toBeTruthy();
    expect((screen.getByLabelText("Question") as HTMLInputElement).value).toBe("");

    fireEvent.change(screen.getByLabelText("Question"), { target: { value: "And next?" } });
    fireEvent.click(screen.getByRole("button", { name: /^ask$/i }));
    await waitFor(() => expect(within(conversation).getAllByText("Gemini")).toHaveLength(2));
    expect(within(conversation).getAllByRole("listitem")).toHaveLength(2);
    await expectNoAxeViolations(container);
  });

  it("a failed question shows retry inside the conversation", async () => {
    mockApi(["/api/ask"]);
    renderWithNetwork(<AskSection network={exampleNetwork} analysis={exampleAnalysis} />);
    fireEvent.change(screen.getByLabelText("Question"), { target: { value: "Who is short?" } });
    fireEvent.click(screen.getByRole("button", { name: /^ask$/i }));
    const alert = await screen.findByRole("alert");
    fireEvent.click(within(alert).getByRole("button", { name: /retry/i }));
    expect(await screen.findByText(/runs out of Amoxicillin 500mg first/)).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("suggested question chips fill the question box without sending", () => {
    const fetchMock = mockApi();
    renderWithNetwork(<AskSection network={exampleNetwork} analysis={exampleAnalysis} />);
    const chips = within(screen.getByRole("list", { name: "Suggested questions" })).getAllByRole(
      "button",
    );
    expect(chips.map((c) => c.textContent)).toEqual([
      "Why is Insulin Glargine short at CHC B?",
      "Should CHC B send Amoxicillin 500mg to District Hospital A?",
      "What should we order first, and by when?",
    ]);
    fireEvent.click(chips[0] as HTMLElement);
    const input = screen.getByLabelText("Question") as HTMLInputElement;
    expect(input.value).toBe("Why is Insulin Glargine short at CHC B?");
    expect(document.activeElement).toBe(input);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("what-if compares before and after and explains the change", async () => {
    mockApi();
    const { container } = renderWithNetwork(
      <AskSection network={exampleNetwork} analysis={exampleAnalysis} />,
    );
    fireEvent.change(screen.getByLabelText("Demand change (%)"), { target: { value: "80" } });
    fireEvent.click(screen.getByRole("button", { name: /run scenario/i }));
    const table = await screen.findByRole("table", { name: /before and after/i });
    const deferred = within(table).getByRole("rowheader", { name: "Deferred cost" }).closest("tr");
    expect(deferred?.textContent).toMatch(/₹0/);
    expect(screen.getByText(/Recommendation:/)).toBeTruthy();
    await expectNoAxeViolations(container);
  });

  it("what-if validates its inputs and offers every change kind", () => {
    mockApi();
    renderWithNetwork(<AskSection network={exampleNetwork} analysis={exampleAnalysis} />);
    fireEvent.change(screen.getByLabelText("Demand change (%)"), { target: { value: "900" } });
    fireEvent.click(screen.getByRole("button", { name: /run scenario/i }));
    expect(screen.getByRole("alert").textContent).toMatch(/between −90% and \+300%/);
    fireEvent.change(screen.getByLabelText("Change"), { target: { value: "route_closed" } });
    expect(screen.getByLabelText("Route")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Change"), { target: { value: "lead_time_change" } });
    expect(screen.getByLabelText("New lead time (days)")).toBeTruthy();
  });

  it("builds each scenario change through the API schema", () => {
    const base = {
      facilityId: "FAC_A",
      medicineId: "MED_X",
      percent: "10",
      routeIndex: "0",
      days: "9",
    };
    expect(toScenarioChange({ ...base, kind: "route_closed" }, exampleNetwork.routes)).toEqual({
      ok: true,
      change: { kind: "route_closed", fromId: "FAC_B", toId: "FAC_A" },
    });
    expect(toScenarioChange({ ...base, kind: "lead_time_change", days: "99" }, [])).toMatchObject({
      ok: false,
    });
    expect(toScenarioChange({ ...base, kind: "route_closed" }, [])).toMatchObject({ ok: false });
  });
});
