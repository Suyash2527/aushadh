import { describe, expect, it } from "vitest";
import { createProposalId } from "../../src/lib/redistribution/proposal";

describe("createProposalId", () => {
  it("creates deterministic transfer proposal IDs", () => {
    const id1 = createProposalId("MED_X", "FAC_B", "FAC_A", "B-X-1");
    const id2 = createProposalId("MED_X", "FAC_B", "FAC_A", "B-X-1");
    expect(id1).toBe("TR-MED_X-FAC_B-FAC_A-B-X-1");
    expect(id1).toBe(id2);
  });
});
