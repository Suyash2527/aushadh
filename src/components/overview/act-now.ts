import { formatDate, formatDays, formatDaysNumber, formatQuantity } from "@/lib/format";
import type { NetworkAnalysis } from "@/lib/schemas";
import type { TransferStatus } from "@/lib/workflow/approvals";
import { ACTION_LABEL } from "../shared/format";
import type { Lookup } from "../shared/lookup";
import { batchTargetId, orderTargetId, transferTargetId } from "../shared/targets";

/** One suggested next step, with where its button leads. */
export interface ActItem {
  key: string;
  kind: "transfer" | "order" | "expiry";
  text: string;
  button: string;
  tab: "transfers" | "orders" | "expiry";
  targetId: string;
  /** Facility and medicine it helps; two steps for the same stock line would repeat each other. */
  line: string;
}

const KINDS = ["transfer", "order", "expiry"] as const;
const LIMIT = 3;
const unitOf = (lookup: Lookup, medicineId: string) => lookup.medicine(medicineId)?.unit ?? "unit";

/** Pending transfers, most urgent receiver first. */
function transferItems(
  analysis: NetworkAnalysis,
  lookup: Lookup,
  statusOf: (id: string) => TransferStatus,
): ActItem[] {
  return analysis.proposals
    .filter((p) => statusOf(p.id) === "pending")
    .sort((a, b) => a.receiverDaysBefore - b.receiverDaysBefore)
    .map((p) => {
      const what = `${formatQuantity(p.qty, unitOf(lookup, p.medicineId))} ${lookup.medicineName(p.medicineId)}`;
      const route = `${lookup.facilityName(p.fromId)} → ${lookup.facilityName(p.toId)}`;
      const days = `${formatDaysNumber(p.receiverDaysBefore)} → ${formatDays(p.receiverDaysAfter)}`;
      return {
        key: p.id,
        kind: "transfer",
        text: `Approve transfer: ${what}, ${route} (${days})`,
        button: "Review transfer",
        tab: "transfers",
        targetId: transferTargetId(p.id),
        line: `${p.toId}|${p.medicineId}`,
      };
    });
}

/** Orders in the analysis' own priority order. */
function orderItems(analysis: NetworkAnalysis, lookup: Lookup): ActItem[] {
  return analysis.orders.map((o) => {
    const by = o.orderBy === null ? "" : ` by ${formatDate(o.orderBy)}`;
    const deferred = o.status === "deferred" ? " (deferred by budget)" : "";
    const what = `${formatQuantity(o.orderQty, unitOf(lookup, o.medicineId))} ${lookup.medicineName(o.medicineId)}`;
    return {
      key: `order-${o.facilityId}-${o.medicineId}`,
      kind: "order",
      text: `Order ${what} for ${lookup.facilityName(o.facilityId)}${by}${deferred}`,
      button: "Open order",
      tab: "orders",
      targetId: orderTargetId(o.facilityId, o.medicineId),
      line: `${o.facilityId}|${o.medicineId}`,
    };
  });
}

/** Batches that will expire unused, with the action the analysis suggests. */
function expiryItems(analysis: NetworkAnalysis, lookup: Lookup): ActItem[] {
  return analysis.expiryActions.map((a) => {
    const target =
      a.targetFacilityId === undefined ? "" : ` to ${lookup.facilityName(a.targetFacilityId)}`;
    const units = formatQuantity(a.unitsExpiringUnused, unitOf(lookup, a.medicineId));
    const where = `${lookup.medicineName(a.medicineId)} at ${lookup.facilityName(a.facilityId)}`;
    const action = `${ACTION_LABEL[a.action].toLowerCase()}${target}`;
    return {
      key: `expiry-${a.facilityId}-${a.medicineId}-${a.batchId}`,
      kind: "expiry",
      text: `${units} of ${where} will expire unused: ${action}`,
      button: "See batch",
      tab: "expiry",
      targetId: batchTargetId(a.facilityId, a.medicineId, a.batchId),
      line: `${a.facilityId}|${a.medicineId}|expiry`,
    };
  });
}

/** The top three steps: the first of each kind, then the next most urgent, one per stock line. */
export function actNow(
  analysis: NetworkAnalysis,
  lookup: Lookup,
  statusOf: (id: string) => TransferStatus,
): ActItem[] {
  const all = [
    ...transferItems(analysis, lookup, statusOf),
    ...orderItems(analysis, lookup),
    ...expiryItems(analysis, lookup),
  ];
  const picked: ActItem[] = [];
  const lines = new Set<string>();
  const fresh = (item: ActItem) => !lines.has(item.line);
  const take = (item: ActItem | undefined) => {
    if (item === undefined || picked.length >= LIMIT || !fresh(item)) return;
    picked.push(item);
    lines.add(item.line);
  };
  for (const kind of KINDS) take(all.find((item) => item.kind === kind && fresh(item)));
  for (const item of all) take(item);
  return picked;
}
