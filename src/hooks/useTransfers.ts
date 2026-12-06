"use client";

import { useCallback, useMemo, useState } from "react";
import { AppError } from "@/lib/errors";
import type { TransferProposal } from "@/lib/redistribution/proposal";
import {
  type ApprovalAction,
  type ApprovalState,
  type AuditEntry,
  type TransferStatus,
  createApprovalState,
  transitionTransfer,
} from "@/lib/workflow/approvals";

/** The only actor in this single-user tool; recorded on every audit entry. */
export const ACTOR = "Pharmacist";

/** Approval state and actions for the current transfer proposals. */
export interface TransfersState {
  statusOf: (id: string) => TransferStatus;
  auditLog: readonly AuditEntry[];
  /** Approved or dispatched transfers: both are inbound stock for ordering. */
  inboundIds: readonly string[];
  approve: (id: string) => string | null;
  reject: (id: string, reason: string) => string | null;
  dispatch: (id: string) => string | null;
}

interface Held {
  key: string;
  state: ApprovalState;
}

/** Track approve / reject / dispatch through workflow/approvals.ts, resetting when proposals change. */
export function useTransfers(proposals: readonly TransferProposal[]): TransfersState {
  const key = proposals.map((p) => p.id).join("\n");
  const [held, setHeld] = useState<Held>(() => ({ key, state: createApprovalState(proposals) }));
  // A new proposal set (new source) starts a fresh ledger; adjusting during render avoids a flash.
  let current = held;
  if (held.key !== key) {
    current = { key, state: createApprovalState(proposals) };
    setHeld(current);
  }
  const state = current.state;

  const apply = useCallback(
    (proposalId: string, action: ApprovalAction, reason?: string): string | null => {
      try {
        const next = transitionTransfer(state, {
          proposalId,
          action,
          actor: ACTOR,
          at: new Date().toISOString(),
          ...(reason === undefined ? {} : { reason }),
        });
        setHeld({ key, state: next });
        return null;
      } catch (error) {
        if (error instanceof AppError) return error.message;
        throw error;
      }
    },
    [state, key],
  );

  const inboundIds = useMemo(
    () =>
      Object.entries(state.statuses)
        .filter(([, status]) => status === "approved" || status === "dispatched")
        .map(([id]) => id),
    [state],
  );

  const statusOf = useCallback((id: string) => state.statuses[id] ?? "pending", [state]);
  const approve = useCallback((id: string) => apply(id, "approve"), [apply]);
  const reject = useCallback((id: string, why: string) => apply(id, "reject", why), [apply]);
  const dispatch = useCallback((id: string) => apply(id, "dispatch"), [apply]);
  return { statusOf, auditLog: state.auditLog, inboundIds, approve, reject, dispatch };
}
