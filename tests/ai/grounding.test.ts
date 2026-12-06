import { describe, expect, it } from "vitest";
import {
  collectDigestNumbers,
  groundBriefResponse,
  groundScenarioExplanation,
  groundSentenceText,
} from "../../src/lib/ai/grounding";
import type { BriefResponse, ScenarioExplanation } from "../../src/lib/ai/schemas";

describe("collectDigestNumbers and groundSentenceText", () => {
  it("accepts exact numbers, 1-decimal rounding, and integer percentages from digest", () => {
    const allowed = collectDigestNumbers({ daysLeft: 3.846, probability: 0.942, qty: 100 });
    const text = "Facility has 3.8 days left with 94% stockout risk. Hallucinated 42 units here.";
    const grounded = groundSentenceText(text, allowed, "Fallback.");
    expect(grounded).toBe("Facility has 3.8 days left with 94% stockout risk.");
  });

  it("falls back when every sentence contains ungrounded numbers", () => {
    const allowed = collectDigestNumbers({ qty: 10 });
    expect(groundSentenceText("Only 999 units remain.", allowed, "Safe fallback.")).toBe(
      "Safe fallback.",
    );
  });
});

describe("groundBriefResponse and groundScenarioExplanation", () => {
  it("replaces ungrounded brief headline while keeping grounded causes and actions", () => {
    const allowed = collectDigestNumbers({ criticalCount: 2, daysLeft: 4.1, qty: 15 });
    const fallback: BriefResponse = {
      headline: "2 critical items.",
      causes: ["2 rows critical."],
      affected: [{ facilityId: "FAC_A", medicineId: "MED_X", daysLeft: 4.1 }],
      actions: [{ action: "Move 15 units.", why: "4.1 days left.", impact: "Avoids stockout." }],
      source: "fallback",
    };
    const model: BriefResponse = {
      headline: "99 critical shortages.",
      causes: ["2 rows critical.", "777 unknown units."],
      affected: [{ facilityId: "FAC_A", medicineId: "MED_X", daysLeft: 4.1 }],
      actions: [{ action: "Move 15 units.", why: "4.1 days left.", impact: "Avoids stockout." }],
      source: "gemini",
    };
    const grounded = groundBriefResponse(model, fallback, allowed);
    expect(grounded.headline).toBe("2 critical items.");
    expect(grounded.causes).toEqual(["2 rows critical."]);
    expect(grounded.source).toBe("gemini");
  });

  it("grounds scenario explanation sentences against combined digest numbers", () => {
    const allowed = collectDigestNumbers({ before: 2, after: 4 });
    const fallback: ScenarioExplanation = {
      summary: "Critical count moved from 2 to 4.",
      keyChanges: ["Moved from 2 to 4."],
      recommendation: "Approve transfers.",
      source: "fallback",
    };
    const model: ScenarioExplanation = {
      summary: "Critical count moved from 2 to 4. Also 888 fake items appeared.",
      keyChanges: ["Moved from 2 to 4."],
      recommendation: "Approve transfers.",
      source: "gemini",
    };
    const grounded = groundScenarioExplanation(model, fallback, allowed);
    expect(grounded.summary).toBe("Critical count moved from 2 to 4.");
  });
});
