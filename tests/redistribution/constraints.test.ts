import { describe, expect, it } from "vitest";
import { validateTransferRoute } from "../../src/lib/redistribution/constraints";
import type { Facility, Medicine, Route } from "../../src/lib/schemas";

const BASE_FACILITY: Facility = {
  id: "F2",
  name: "PHC",
  district: "D1",
  hasColdChain: true,
  kind: "phc",
};

const COLD_MED: Medicine = {
  id: "M1",
  name: "Insulin",
  form: "vial",
  unit: "vial",
  packSize: 5,
  leadTimeDays: 5,
  unitCostInr: 100,
  isColdChain: true,
  ven: "vital",
};

const BASE_ROUTE: Route = {
  fromId: "F1",
  toId: "F2",
  transitHours: 6,
  distanceKm: 40,
  capacityUnits: 30,
  hasColdChain: true,
  costInr: 250,
};

describe("validateTransferRoute", () => {
  it("accepts valid routes respecting cold-chain, safety margin, and capacity", () => {
    const res = validateTransferRoute({
      route: BASE_ROUTE,
      medicine: COLD_MED,
      destinationFacility: BASE_FACILITY,
      batchDaysToExpiry: 2,
      qty: 20,
    });
    expect(res).toEqual({ isValid: true, reasons: [] });
  });

  it("rejects missing routes, cold-chain violations, expiry in transit, and over-capacity", () => {
    expect(
      validateTransferRoute({
        route: undefined,
        medicine: COLD_MED,
        destinationFacility: BASE_FACILITY,
        batchDaysToExpiry: 10,
        qty: 5,
      }),
    ).toEqual({ isValid: false, reasons: ["NO_ROUTE"] });

    expect(
      validateTransferRoute({
        route: { ...BASE_ROUTE, hasColdChain: false },
        medicine: COLD_MED,
        destinationFacility: { ...BASE_FACILITY, hasColdChain: false },
        batchDaysToExpiry: 1,
        qty: 40,
      }),
    ).toEqual({
      isValid: false,
      reasons: [
        "COLD_CHAIN_ROUTE_REQUIRED",
        "COLD_CHAIN_FACILITY_REQUIRED",
        "EXPIRES_IN_TRANSIT",
        "EXCEEDS_ROUTE_CAPACITY",
      ],
    });

    expect(
      validateTransferRoute({
        route: BASE_ROUTE,
        medicine: COLD_MED,
        destinationFacility: BASE_FACILITY,
        batchDaysToExpiry: 10,
        qty: 0,
      }),
    ).toEqual({ isValid: false, reasons: ["INVALID_QTY"] });
  });
});
