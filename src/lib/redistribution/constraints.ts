import { HOURS_PER_DAY, TRANSIT_SAFETY_HOURS } from "../constants";
import type { Facility, Medicine, Route } from "../schemas";

/** Machine-readable constraint rejection codes for medicine transfers. */
export type ConstraintReasonCode =
  | "NO_ROUTE"
  | "COLD_CHAIN_ROUTE_REQUIRED"
  | "COLD_CHAIN_FACILITY_REQUIRED"
  | "EXPIRES_IN_TRANSIT"
  | "EXCEEDS_ROUTE_CAPACITY"
  | "INVALID_QTY";

/** Parameters evaluated when checking transfer feasibility. */
export interface RouteValidationInput {
  route: Route | undefined;
  medicine: Medicine;
  destinationFacility: Facility | undefined;
  batchDaysToExpiry: number;
  qty: number;
}

/** Result of evaluating transfer route and batch constraints. */
export interface RouteValidationResult {
  isValid: boolean;
  reasons: ConstraintReasonCode[];
}

/** Validate whether a batch quantity can safely move along a route. */
export function validateTransferRoute(
  input: RouteValidationInput,
): RouteValidationResult {
  const { route, medicine, destinationFacility, batchDaysToExpiry, qty } =
    input;
  if (route === undefined) {
    return { isValid: false, reasons: ["NO_ROUTE"] };
  }
  const reasons: ConstraintReasonCode[] = [];
  if (medicine.isColdChain && !route.hasColdChain) {
    reasons.push("COLD_CHAIN_ROUTE_REQUIRED");
  }
  if (
    medicine.isColdChain &&
    destinationFacility !== undefined &&
    !destinationFacility.hasColdChain
  ) {
    reasons.push("COLD_CHAIN_FACILITY_REQUIRED");
  }
  const batchHoursToExpiry = batchDaysToExpiry * HOURS_PER_DAY;
  if (!(route.transitHours + TRANSIT_SAFETY_HOURS < batchHoursToExpiry)) {
    reasons.push("EXPIRES_IN_TRANSIT");
  }
  if (qty <= 0) {
    reasons.push("INVALID_QTY");
  } else if (qty > route.capacityUnits) {
    reasons.push("EXCEEDS_ROUTE_CAPACITY");
  }
  return { isValid: reasons.length === 0, reasons };
}
