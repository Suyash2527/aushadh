"use client";

import { useState } from "react";
import type { TransferStatus } from "@/lib/workflow/approvals";
import { Icon } from "../shared/Icon";
import shared from "../shared/shared.module.css";
import { RejectForm } from "./RejectForm";
import styles from "./transfers.module.css";

/** Workflow callbacks; each returns the workflow's error message or null on success. */
export interface TransferHandlers {
  approve: (id: string) => string | null;
  reject: (id: string, reason: string) => string | null;
  dispatch: (id: string) => string | null;
  print: (id: string) => void;
}

/** Approve and Reject, offered only while a transfer is pending. */
function PendingButtons(props: { onApprove: () => void; onReject: () => void }) {
  return (
    <>
      <button type="button" className={shared.primary} onClick={props.onApprove}>
        <Icon name="check" /> Approve
      </button>
      <button type="button" className={shared.button} onClick={props.onReject}>
        <Icon name="cross" /> Reject
      </button>
    </>
  );
}

/** Buttons for the actions the workflow allows in the current status. */
export function TransferActions(props: {
  proposalId: string;
  status: TransferStatus;
  handlers: TransferHandlers;
  onMessage: (message: string | null) => void;
}) {
  const { proposalId: id, status, handlers, onMessage } = props;
  const [rejecting, setRejecting] = useState(false);

  if (rejecting) {
    return (
      <RejectForm
        onReject={(reason) => {
          const error = handlers.reject(id, reason);
          if (error === null) setRejecting(false);
          return error;
        }}
        onCancel={() => setRejecting(false)}
      />
    );
  }
  return (
    <div className={styles.actions}>
      {status === "pending" && (
        <PendingButtons
          onApprove={() => onMessage(handlers.approve(id))}
          onReject={() => setRejecting(true)}
        />
      )}
      {status === "approved" && (
        <button
          type="button"
          className={shared.button}
          onClick={() => onMessage(handlers.dispatch(id))}
        >
          <Icon name="truck" /> Mark dispatched
        </button>
      )}
      {(status === "approved" || status === "dispatched") && (
        <button type="button" className={shared.button} onClick={() => handlers.print(id)}>
          <Icon name="print" /> Print transfer order
        </button>
      )}
    </div>
  );
}
