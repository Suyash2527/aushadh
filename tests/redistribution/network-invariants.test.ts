import { describe, expect, it } from "vitest";
import { createDefaultScenario } from "../../src/lib/data/scenario";
import { simulateNetwork } from "../../src/lib/data/simulator";
import { matchRedistribution } from "../../src/lib/redistribution/match";
import { buildFacilityState } from "../../src/lib/redistribution/proposal";
import type { Medicine, Network } from "../../src/lib/schemas";

/** Units a donor may give: its surplus above the safety floor plus units that would expire unused anyway. */
function donorAllowance(network: Network, medicine: Medicine, facilityId: string): number {
  const facility = network.facilities.find((item) => item.id === facilityId);
  const record = network.stock.find(
    (item) => item.facilityId === facilityId && item.medicineId === medicine.id,
  );
  if (facility === undefined || record === undefined) return 0;
  const state = buildFacilityState({ facility, record, medicine, asOf: network.asOf });
  return Math.max(0, state.fefo.usableStock - state.floor) + state.fefo.totalExpiringUnused;
}

/** Checks every proposal against the rules a pharmacist would audit. */
function expectNetworkRulesHold(network: Network): void {
  const proposals = matchRedistribution(network);
  for (const medicine of network.medicines) {
    const givenByDonor = new Map<string, number>();
    for (const proposal of proposals.filter((item) => item.medicineId === medicine.id)) {
      const route = network.routes.find(
        (item) => item.fromId === proposal.fromId && item.toId === proposal.toId,
      );
      expect(route).toBeDefined();
      expect(proposal.qty).toBeGreaterThan(0);
      expect(proposal.receiverDaysAfter).toBeGreaterThanOrEqual(proposal.receiverDaysBefore);
      if (medicine.isColdChain) expect(route?.hasColdChain).toBe(true);
      givenByDonor.set(proposal.fromId, (givenByDonor.get(proposal.fromId) ?? 0) + proposal.qty);
    }
    for (const [donorId, given] of givenByDonor) {
      // One unit of tolerance covers rounding a fractional floor.
      expect(given).toBeLessThanOrEqual(donorAllowance(network, medicine, donorId) + 1);
    }
  }
}

describe("redistribution network rules", () => {
  it("moves Medicine X from Facility B to Facility A in the brief's example", () => {
    const proposal = matchRedistribution(createDefaultScenario()).find(
      (item) => item.medicineId === "MED_X" && item.fromId === "FAC_B" && item.toId === "FAC_A",
    );
    expect(proposal?.receiverDaysBefore).toBeLessThan(5);
    expect(proposal?.receiverDaysAfter).toBeGreaterThan(10);
    expect(proposal?.unitsSavedFromExpiry).toBeGreaterThan(0);
  });

  it("respects routes, cold chain and donor floors on 40 simulated networks", () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      expectNetworkRulesHold(simulateNetwork({ seed, facilityCount: 6, medicineCount: 8 }));
    }
  });
});
