import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { analyzeNetwork } from "../../src/lib/analysis/network";
import { createDefaultScenario } from "../../src/lib/data/scenario";

const generateContentMock = vi.fn();

vi.mock("@google/genai", async () => {
  const actual = await vi.importActual<typeof import("@google/genai")>("@google/genai");
  return {
    ...actual,
    // A class, because the SDK client is created with `new`.
    GoogleGenAI: class {
      models = { generateContent: generateContentMock };
    },
  };
});

import {
  answerNetworkQuestion,
  clearAiCache,
  explainScenarioImpact,
  generateNetworkBrief,
} from "../../src/lib/ai/tasks";
import { applyScenarioChange } from "../../src/lib/analysis/scenario-change";
import { buildNameBook } from "../../src/lib/ai/names";

const names = buildNameBook(createDefaultScenario());

describe("AI tasks with mocked @google/genai", () => {
  const originalKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    process.env.GEMINI_API_KEY = "test-key";
    clearAiCache();
    generateContentMock.mockReset();
  });

  afterEach(() => {
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
  });

  it("returns grounded gemini brief and serves subsequent identical digest from cache", async () => {
    const analysis = analyzeNetwork(createDefaultScenario());
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        headline: `${analysis.totals.criticalCount} critical stock alerts.`,
        causes: [`${analysis.totals.criticalCount} rows below lead time.`],
        affected: [{ facilityId: "FAC_A", medicineId: "MED_X", daysLeft: 4.1 }],
        actions: [
          { action: "Transfer Amoxicillin 500mg.", why: "Low stock.", impact: "Avoids stockout." },
        ],
      }),
    });
    const first = await generateNetworkBrief(analysis, names, "en");
    const second = await generateNetworkBrief(analysis, names, "en");
    expect(first.source).toBe("gemini");
    expect(second).toEqual(first);
    expect(generateContentMock).toHaveBeenCalledTimes(1);
  });

  it("falls back on invalid JSON, timeout, and missing API key", async () => {
    const analysis = analyzeNetwork(createDefaultScenario());
    generateContentMock.mockResolvedValueOnce({ text: "{not-valid-json" });
    expect((await generateNetworkBrief(analysis, names)).source).toBe("fallback");

    clearAiCache();
    generateContentMock.mockRejectedValueOnce(new DOMException("Aborted", "AbortError"));
    expect(
      (await answerNetworkQuestion(analysis, names, "Which facility is critical?")).source,
    ).toBe("fallback");

    clearAiCache();
    delete process.env.GEMINI_API_KEY;
    expect((await generateNetworkBrief(analysis, names)).source).toBe("fallback");
    expect(generateContentMock).toHaveBeenCalledTimes(2);
  });

  it("does not cache a fallback, so the next call tries Gemini again", async () => {
    const analysis = analyzeNetwork(createDefaultScenario());
    delete process.env.GEMINI_API_KEY;
    expect((await generateNetworkBrief(analysis, names)).source).toBe("fallback");
    process.env.GEMINI_API_KEY = "test-key";
    generateContentMock.mockRejectedValueOnce(new Error("temporary outage"));
    expect((await answerNetworkQuestion(analysis, names, "Who is short?")).source).toBe("fallback");
    generateContentMock.mockResolvedValue({
      text: JSON.stringify({
        headline: "Stock is short at CHC B.",
        causes: [],
        affected: [],
        actions: [],
        answer: "CHC B is short of Insulin Glargine.",
        citedRowIds: ["FAC_B:MED_Y"],
        isAnswerable: true,
      }),
    });
    expect((await generateNetworkBrief(analysis, names)).source).toBe("gemini");
    expect((await answerNetworkQuestion(analysis, names, "Who is short?")).source).toBe("gemini");
  });
});

describe("AI grounding and retry behavior", () => {
  beforeEach(() => {
    process.env.GEMINI_API_KEY = "test-key";
    clearAiCache();
    generateContentMock.mockReset();
  });

  it("drops ungrounded numbers in ask response and retries once on 429", async () => {
    const analysis = analyzeNetwork(createDefaultScenario());
    generateContentMock
      .mockRejectedValueOnce({ status: 429, message: "Rate limit" })
      .mockResolvedValueOnce({
        text: JSON.stringify({
          answer: `Amoxicillin 500mg at District Hospital A is critical with ${analysis.totals.criticalCount} alerts. Fake 98765 units.`,
          citedRowIds: ["FAC_A:MED_X", "FAKE:ROW"],
          isAnswerable: true,
        }),
      });
    const res = await answerNetworkQuestion(analysis, names, "What is critical?");
    expect(generateContentMock).toHaveBeenCalledTimes(2);
    expect(res.source).toBe("gemini");
    expect(res.answer).not.toContain("98765");
    expect(res.citedRowIds).toEqual(["FAC_A:MED_X"]);
  });

  it("explains before/after scenario via Gemini or fallback", async () => {
    const scenario = createDefaultScenario();
    const before = analyzeNetwork(scenario);
    const change = { kind: "route_closed" as const, fromId: "FAC_B", toId: "FAC_A" };
    const after = analyzeNetwork(applyScenarioChange(scenario, change));
    generateContentMock.mockResolvedValueOnce({
      text: JSON.stringify({
        summary: `Critical items stayed at ${after.totals.criticalCount}.`,
        keyChanges: [`Proposals dropped to ${after.proposals.length}.`],
        recommendation: "Reopen route.",
      }),
    });
    const explanation = await explainScenarioImpact(before, after, change, names);
    expect(explanation.source).toBe("gemini");
    expect(explanation.summary).toContain(String(after.totals.criticalCount));
  });
});
