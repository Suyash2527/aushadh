import { describe, expect, it } from "vitest";
import { AppError } from "../../src/lib/errors";
import type { TransferProposal } from "../../src/lib/redistribution/proposal";
import { createApprovalState, transitionTransfer } from "../../src/lib/workflow/approvals";

const SAMPLE_PROPOSALS: TransferProposal[] = [
  {
    id: "TR-1",
    medicineId: "MED_X",
    fromId: "FAC_B",
    toId: "FAC_A",
    batchId: "B1",
    qty: 15,
    transitHours: 4,
    costInr: 400,
    receiverDaysBefore: 4,
    receiverDaysAfter: 15,
    donorDaysBefore: 35,
    donorDaysAfter: 35,
    unitsSavedFromExpiry: 15,
    reasons: ["RECEIVER_CRITICAL"],
  },
  {
    id: "TR-2",
    medicineId: "MED_Z",
    fromId: "FAC_C",
    toId: "FAC_B",
    batchId: "Z1",
    qty: 20,
    transitHours: 5,
    costInr: 500,
    receiverDaysBefore: 5,
    receiverDaysAfter: 12,
    donorDaysBefore: 40,
    donorDaysAfter: 33,
    unitsSavedFromExpiry: 0,
    reasons: ["RECEIVER_CRITICAL"],
  },
];

describe("approvals workflow", () => {
  it("transitions pending -> approved -> dispatched and pending -> rejected purely", () => {
    const initial = createApprovalState(SAMPLE_PROPOSALS);
    const approved = transitionTransfer(initial, {
      proposalId: "TR-1",
      action: "approve",
      actor: "district_pharmacist",
      at: "2026-12-01T10:00:00Z",
    });
    const dispatched = transitionTransfer(approved, {
      proposalId: "TR-1",
      action: "dispatch",
      actor: "depot_manager",
      at: "2026-12-01T12:00:00Z",
    });
    const rejected = transitionTransfer(dispatched, {
      proposalId: "TR-2",
      action: "reject",
      actor: "district_pharmacist",
      at: "2026-12-01T13:00:00Z",
      reason: "Road blocked due to flood",
    });

    expect(initial.statuses["TR-1"]).toBe("pending");
    expect(initial.auditLog).toHaveLength(0);
    expect(rejected.statuses).toEqual({ "TR-1": "dispatched", "TR-2": "rejected" });
    expect(rejected.auditLog).toHaveLength(3);
    expect(rejected.auditLog[2]?.reason).toBe("Road blocked due to flood");
  });

  it("throws AppError on illegal transitions, bad rejection reasons, and unknown IDs", () => {
    const initial = createApprovalState(SAMPLE_PROPOSALS);
    expect(() =>
      transitionTransfer(initial, {
        proposalId: "TR-1",
        action: "dispatch",
        actor: "u",
        at: "2026-12-01",
      }),
    ).toThrow(AppError);
    expect(() =>
      transitionTransfer(initial, {
        proposalId: "TR-1",
        action: "reject",
        actor: "u",
        at: "2026-12-01",
        reason: "no",
      }),
    ).toThrow(AppError);
    expect(() =>
      transitionTransfer(initial, {
        proposalId: "TR-1",
        action: "reject",
        actor: "u",
        at: "2026-12-01",
        reason: "x".repeat(201),
      }),
    ).toThrow(AppError);
    expect(() =>
      transitionTransfer(initial, {
        proposalId: "MISSING",
        action: "approve",
        actor: "u",
        at: "2026-12-01",
      }),
    ).toThrow(AppError);
  });
});
