import { describe, expect, it } from "vitest";
import { buildFallbackAsk, buildFallbackBrief } from "../../src/lib/ai/fallback";
import { buildFallbackScenarioExplanation } from "../../src/lib/ai/fallback-scenario";
import { buildNameBook } from "../../src/lib/ai/names";
import { buildNetworkDigest } from "../../src/lib/ai/prompts";
import { analyzeNetwork } from "../../src/lib/analysis/network";
import { applyScenarioChange } from "../../src/lib/analysis/scenario-change";
import { createDefaultScenario } from "../../src/lib/data/scenario";

const network = createDefaultScenario();
const names = buildNameBook(network);
const analysis = analyzeNetwork(network);
const IDS = /\b(FAC|MED)_[A-Z]\b/;

/** Every sentence the brief would print, joined the way the UI joins them. */
function briefText(): string {
  const brief = buildFallbackBrief(analysis, names);
  const actions = brief.actions.map((a) => `${a.action} ${a.why} ${a.impact}`);
  return [brief.headline, ...brief.causes, ...actions].join(" ");
}

describe("fallback text a district pharmacist reads", () => {
  it("names facilities and medicines and never prints ids", () => {
    const text = briefText();
    expect(text).toContain(
      "Transfer 12 strips of Amoxicillin 500mg from CHC B to District Hospital A.",
    );
    expect(text).not.toMatch(IDS);
    expect(buildFallbackAsk(analysis, names, "q").answer).not.toMatch(IDS);
    expect(buildFallbackAsk(analysis, names, "q").answer).toContain("Insulin Glargine at CHC B");
  });

  it("uses plain counts, whole units and no double full stops", () => {
    const text = briefText();
    expect(text).toContain("4 of 9 stock lines across 3 facilities are critical");
    expect(text).toContain("28 units will expire before they can be dispensed.");
    expect(text).not.toMatch(/\.\./);
    expect(text).not.toMatch(/\brows?\b/);
  });

  it("mentions the expiry saving only when there is one", () => {
    const actions = buildFallbackBrief(analysis, names).actions;
    expect(actions[0]?.impact).toBe("Saves 12 strips from expiry; transport costs ₹400.");
    expect(actions[2]?.impact).toBe("Transport costs ₹400.");
    expect(actions.map((a) => a.impact).join(" ")).not.toMatch(/Saves 0/);
  });

  it("describes a what-if change with names", () => {
    const change = { kind: "route_closed" as const, fromId: "FAC_B", toId: "FAC_A" };
    const after = analyzeNetwork(applyScenarioChange(network, change));
    const result = buildFallbackScenarioExplanation(analysis, after, change, names);
    expect(result.summary).toMatch(/^With the route from CHC B to District Hospital A closed/);
    expect([result.summary, ...result.keyChanges].join(" ")).not.toMatch(IDS);
  });

  it("puts names beside ids in the digest the model reads", () => {
    const digest = buildNetworkDigest(analysis, names);
    expect(digest.topProposals[0]).toMatchObject({ from: "CHC B", to: "District Hospital A" });
    expect(digest.topRisks[0]?.medicine).toBe("Insulin Glargine");
  });
});

describe("whole units in the analysis", () => {
  it("rounds usable stock down and units expiring unused up", () => {
    const b = analysis.rows.find((r) => r.rowId === "FAC_B:MED_X");
    expect(b?.usableStock).toBe(72);
    expect(b?.expiringUnits).toBe(28);
    expect(analysis.totals.unitsAtRiskOfExpiry).toBe(28);
    expect(analysis.expiryActions[0]?.unitsExpiringUnused).toBe(28);
    expect(analysis.rows.every((r) => Number.isInteger(r.usableStock))).toBe(true);
  });
});
