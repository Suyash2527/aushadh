import type { RiskTier } from "../forecast/stockout";
import type { Medicine, Network, Route } from "../schemas";
import { validateTransferRoute } from "./constraints";
import {
  type FacilityStockState,
  type TransferProposal,
  applyBatchTransfer,
  buildFacilityState,
} from "./proposal";

const RISK_ORDER: Record<RiskTier, number> = { critical: 0, warning: 1, ok: 2 };

/** Donate batches from one donor along one route until need or capacity is exhausted. */
function donateAlongRoute(params: {
  donor: FacilityStockState;
  receiver: FacilityStockState;
  route: Route;
  medicine: Medicine;
  asOf: string;
  need: number;
  capRemaining: number;
}): { proposals: TransferProposal[]; donated: number } {
  const { donor, receiver, route, medicine, asOf } = params;
  let need = params.need;
  let cap = params.capRemaining;
  const proposals: TransferProposal[] = [];
  const batches = [...donor.fefo.batches].sort(
    (a, b) =>
      (a.unitsExpiringUnused > 0 ? 0 : 1) - (b.unitsExpiringUnused > 0 ? 0 : 1) ||
      a.expiryDate.localeCompare(b.expiryDate),
  );
  for (const batch of batches) {
    if (need <= 0 || cap <= 0) break;
    const surplus = Math.max(0, donor.fefo.usableStock - donor.floor);
    const available = Math.floor(batch.unitsExpiringUnused + surplus);
    const qty = Math.min(batch.qty, available, cap, Math.ceil(need));
    const check = validateTransferRoute({
      route,
      medicine,
      destinationFacility: receiver.facility,
      batchDaysToExpiry: batch.daysToExpiry,
      qty,
    });
    if (!check.isValid) continue;
    const proposal = applyBatchTransfer({ donor, receiver, medicine, route, batch, qty, asOf });
    if (proposal !== undefined) {
      proposals.push(proposal);
      need = Math.max(0, need - proposal.qty);
      cap -= proposal.qty;
    }
  }
  return { proposals, donated: params.need - need };
}

/** Fill one receiver's shortfall across cheapest valid donor routes. */
function fillReceiver(
  receiver: FacilityStockState,
  states: ReadonlyMap<string, FacilityStockState>,
  routes: readonly Route[],
  context: { routeCap: Map<string, number>; medicine: Medicine; asOf: string },
): TransferProposal[] {
  const proposals: TransferProposal[] = [];
  let need = Math.max(0, receiver.floor - receiver.fefo.usableStock);
  const incoming = routes
    .filter((route) => route.toId === receiver.facility.id)
    .sort((a, b) => a.costInr - b.costInr);
  for (const route of incoming) {
    if (need <= 0) break;
    const donor = states.get(route.fromId);
    if (donor === undefined || donor.fefo.usableStock < donor.floor) continue;
    const key = `${route.fromId}->${route.toId}`;
    const capRemaining = context.routeCap.get(key) ?? route.capacityUnits;
    const result = donateAlongRoute({
      donor,
      receiver,
      route,
      medicine: context.medicine,
      asOf: context.asOf,
      need,
      capRemaining,
    });
    proposals.push(...result.proposals);
    need = Math.max(0, need - result.donated);
    context.routeCap.set(key, capRemaining - result.donated);
  }
  return proposals;
}

/** Generate multi-donor redistribution transfer proposals for the entire network. */
export function matchRedistribution(network: Network): TransferProposal[] {
  const facilityMap = new Map(network.facilities.map((fac) => [fac.id, fac]));
  const proposals: TransferProposal[] = [];
  for (const medicine of network.medicines) {
    const states = new Map<string, FacilityStockState>();
    for (const record of network.stock) {
      const facility =
        record.medicineId === medicine.id ? facilityMap.get(record.facilityId) : undefined;
      if (facility !== undefined) {
        states.set(
          facility.id,
          buildFacilityState({ facility, record, medicine, asOf: network.asOf }),
        );
      }
    }
    const receivers = [...states.values()]
      .filter((state) => state.risk === "critical" || state.risk === "warning")
      .sort(
        (a, b) =>
          RISK_ORDER[a.risk] - RISK_ORDER[b.risk] ||
          (a.daysLeft ?? Infinity) - (b.daysLeft ?? Infinity),
      );
    const routeCap = new Map<string, number>();
    for (const receiver of receivers) {
      proposals.push(
        ...fillReceiver(receiver, states, network.routes, {
          routeCap,
          medicine,
          asOf: network.asOf,
        }),
      );
    }
  }
  return proposals;
}
