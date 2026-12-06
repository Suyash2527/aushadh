import {
  REJECTION_REASON_MAX_LENGTH,
  REJECTION_REASON_MIN_LENGTH,
} from "../constants";
import { AppError } from "../errors";
import type { TransferProposal } from "../redistribution/proposal";

/** Lifecycle states for a transfer proposal. */
export type TransferStatus = "pending" | "approved" | "rejected" | "dispatched";

/** Workflow actions applicable to a transfer proposal. */
export type ApprovalAction = "approve" | "reject" | "dispatch";

/** Immutable audit trail record emitted on every state transition. */
export interface AuditEntry {
  at: string;
  actor: string;
  action: ApprovalAction;
  proposalId: string;
  reason?: string;
}

/** Pure state container tracking proposal statuses and audit history. */
export interface ApprovalState {
  statuses: Record<string, TransferStatus>;
  auditLog: AuditEntry[];
}

/** Input payload for executing a workflow state transition. */
export interface TransitionInput {
  proposalId: string;
  action: ApprovalAction;
  actor: string;
  at: string;
  reason?: string;
}

const TRANSITION_MAP: Record<
  TransferStatus,
  Partial<Record<ApprovalAction, TransferStatus>>
> = {
  pending: { approve: "approved", reject: "rejected" },
  approved: { dispatch: "dispatched" },
  rejected: {},
  dispatched: {},
};

/** Initialize all transfer proposals in the pending state with an empty audit log. */
export function createApprovalState(
  proposals: readonly TransferProposal[],
): ApprovalState {
  const statuses: Record<string, TransferStatus> = {};
  for (const proposal of proposals) {
    statuses[proposal.id] = "pending";
  }
  return { statuses, auditLog: [] };
}

/** Validate rejection reason length between 3 and 200 trimmed characters. */
function validateRejectionReason(reason: string | undefined): string {
  const trimmed = (reason ?? "").trim();
  if (
    trimmed.length < REJECTION_REASON_MIN_LENGTH ||
    trimmed.length > REJECTION_REASON_MAX_LENGTH
  ) {
    throw new AppError(
      "REASON_REQUIRED",
      `Rejection reason must be ${REJECTION_REASON_MIN_LENGTH} to ${REJECTION_REASON_MAX_LENGTH} characters`,
      { length: trimmed.length },
    );
  }
  return trimmed;
}

/** Apply one pure state transition and append an AuditEntry; throws AppError if illegal. */
export function transitionTransfer(
  state: ApprovalState,
  input: TransitionInput,
): ApprovalState {
  const current = state.statuses[input.proposalId];
  if (current === undefined) {
    throw new AppError("NOT_FOUND", `Unknown proposal: ${input.proposalId}`, {
      proposalId: input.proposalId,
    });
  }
  const nextStatus = TRANSITION_MAP[current][input.action];
  if (nextStatus === undefined) {
    throw new AppError(
      "ILLEGAL_TRANSITION",
      `Cannot ${input.action} a transfer in ${current} state`,
      { proposalId: input.proposalId, current, action: input.action },
    );
  }
  const cleanReason =
    input.action === "reject"
      ? validateRejectionReason(input.reason)
      : input.reason?.trim();
  const entry: AuditEntry = {
    at: input.at,
    actor: input.actor.trim(),
    action: input.action,
    proposalId: input.proposalId,
    ...(cleanReason !== undefined && cleanReason.length > 0
      ? { reason: cleanReason }
      : {}),
  };
  return {
    statuses: { ...state.statuses, [input.proposalId]: nextStatus },
    auditLog: [...state.auditLog, entry],
  };
}
