import type { Facility, Medicine, Route } from "../schemas";

/** Facilities A, B and C from the challenge brief's worked example. */
export const SCENARIO_FACILITIES: Facility[] = [
  {
    id: "FAC_A",
    name: "District Hospital A",
    district: "North",
    hasColdChain: true,
    kind: "hospital",
  },
  { id: "FAC_B", name: "CHC B", district: "Central", hasColdChain: true, kind: "chc" },
  { id: "FAC_C", name: "PHC C", district: "South", hasColdChain: true, kind: "phc" },
];

/** Medicines X, Y and Z from the brief; Y needs cold chain so route limits become visible. */
export const SCENARIO_MEDICINES: Medicine[] = [
  {
    id: "MED_X",
    name: "Amoxicillin 500mg",
    form: "tablet",
    unit: "strip",
    packSize: 10,
    leadTimeDays: 7,
    unitCostInr: 45,
    isColdChain: false,
    ven: "vital",
  },
  {
    id: "MED_Y",
    name: "Insulin Glargine",
    form: "vial",
    unit: "vial",
    packSize: 5,
    leadTimeDays: 7,
    unitCostInr: 320,
    isColdChain: true,
    ven: "vital",
  },
  {
    id: "MED_Z",
    name: "ORS Sachet",
    form: "powder",
    unit: "sachet",
    packSize: 20,
    leadTimeDays: 5,
    unitCostInr: 12,
    isColdChain: false,
    ven: "essential",
  },
];

/** Routes between the three facilities; one lacks cold chain to show the constraint. */
export const SCENARIO_ROUTES: Route[] = [
  {
    fromId: "FAC_B",
    toId: "FAC_A",
    transitHours: 4,
    distanceKm: 45,
    capacityUnits: 60,
    hasColdChain: true,
    costInr: 400,
  },
  {
    fromId: "FAC_A",
    toId: "FAC_B",
    transitHours: 4,
    distanceKm: 45,
    capacityUnits: 60,
    hasColdChain: true,
    costInr: 400,
  },
  {
    fromId: "FAC_A",
    toId: "FAC_C",
    transitHours: 6,
    distanceKm: 80,
    capacityUnits: 50,
    hasColdChain: false,
    costInr: 350,
  },
  {
    fromId: "FAC_C",
    toId: "FAC_A",
    transitHours: 6,
    distanceKm: 80,
    capacityUnits: 50,
    hasColdChain: false,
    costInr: 350,
  },
  {
    fromId: "FAC_B",
    toId: "FAC_C",
    transitHours: 5,
    distanceKm: 60,
    capacityUnits: 50,
    hasColdChain: true,
    costInr: 500,
  },
  {
    fromId: "FAC_C",
    toId: "FAC_B",
    transitHours: 5,
    distanceKm: 60,
    capacityUnits: 50,
    hasColdChain: true,
    costInr: 500,
  },
];
