import { z } from "zod";
import {
  MAX_BATCHES_PER_RECORD,
  MAX_FACILITIES,
  MAX_MEDICINES,
  MAX_USAGE_DAYS,
  MIN_USAGE_DAYS,
} from "./constants";
import { isValidIsoDate } from "./dates";

const nonEmptyId = z.string().trim().min(1);
/** Schema validating YYYY-MM-DD calendar dates. */
export const IsoDateSchema = z
  .string()
  .refine(isValidIsoDate, { message: "Expected valid ISO date (YYYY-MM-DD)" });
/** Schema for healthcare facility tiers. */
export const FacilityKindSchema = z.enum(["hospital", "phc", "chc"]);
/** Schema for WHO/Indian VEN essentiality categories. */
export const VenCategorySchema = z.enum(["vital", "essential", "non_essential"]);
/** Schema for stockout risk classification. */
export const RiskTierSchema = z.enum(["critical", "warning", "ok"]);
/** Schema for a healthcare facility node in the supply network. */
export const FacilitySchema = z.object({
  id: nonEmptyId,
  name: nonEmptyId,
  district: nonEmptyId,
  hasColdChain: z.boolean(),
  kind: FacilityKindSchema,
});
/** Schema for a medicine catalog entry. */
export const MedicineSchema = z.object({
  id: nonEmptyId,
  name: nonEmptyId,
  form: nonEmptyId,
  unit: nonEmptyId,
  packSize: z.number().int().min(1),
  leadTimeDays: z.number().nonnegative(),
  unitCostInr: z.number().nonnegative(),
  isColdChain: z.boolean(),
  ven: VenCategorySchema,
});
/** Schema for a single physical medicine batch. */
export const BatchSchema = z.object({
  batchId: nonEmptyId,
  qty: z.number().nonnegative(),
  expiryDate: IsoDateSchema,
});
/** Schema for facility-level medicine stock and historical daily usage. */
export const StockRecordSchema = z.object({
  facilityId: nonEmptyId,
  medicineId: nonEmptyId,
  batches: z.array(BatchSchema).max(MAX_BATCHES_PER_RECORD),
  dailyUsage: z.array(z.number().nonnegative()).min(MIN_USAGE_DAYS).max(MAX_USAGE_DAYS),
});
/** Schema for a directed logistics route between two facilities. */
export const RouteSchema = z.object({
  fromId: nonEmptyId,
  toId: nonEmptyId,
  transitHours: z.number().nonnegative(),
  distanceKm: z.number().nonnegative(),
  capacityUnits: z.number().nonnegative(),
  hasColdChain: z.boolean(),
  costInr: z.number().nonnegative(),
});
/** Schema for the complete medicine supply network snapshot. */
export const NetworkSchema = z.object({
  asOf: IsoDateSchema,
  facilities: z.array(FacilitySchema).max(MAX_FACILITIES),
  medicines: z.array(MedicineSchema).max(MAX_MEDICINES),
  stock: z.array(StockRecordSchema).max(MAX_FACILITIES * MAX_MEDICINES),
  routes: z.array(RouteSchema).max(MAX_FACILITIES * MAX_FACILITIES),
});
/** Schema for one evaluated facility-medicine analysis row. */
export const FacilityMedicineRowSchema = z.object({
  rowId: nonEmptyId,
  facilityId: nonEmptyId,
  medicineId: nonEmptyId,
  usableStock: z.number().int().nonnegative(),
  rate: z.number().nonnegative(),
  trend: z.number(),
  daysLeft: z.number().nonnegative().nullable(),
  hasNoStockoutRisk: z.boolean(),
  probability: z.number().min(0).max(1),
  risk: RiskTierSchema,
  expiringUnits: z.number().int().nonnegative(),
});
/** Schema for an expiry mitigation action. */
export const ExpiryActionSchema = z.object({
  facilityId: nonEmptyId,
  medicineId: nonEmptyId,
  batchId: nonEmptyId,
  unitsExpiringUnused: z.number().int().nonnegative(),
  action: z.enum(["transfer", "use_first", "return_to_supplier"]),
  reasonCode: z.enum([
    "BATCH_EXPIRED",
    "TRANSFER_SURPLUS_TO_DEMAND",
    "PRIORITISE_FEFO_DISPENSING",
    "NO_DEMAND_RETURN_SUPPLIER",
  ]),
  targetFacilityId: nonEmptyId.optional(),
});
/** Schema for a redistribution transfer proposal. */
export const TransferProposalSchema = z.object({
  id: nonEmptyId,
  medicineId: nonEmptyId,
  fromId: nonEmptyId,
  toId: nonEmptyId,
  batchId: nonEmptyId,
  qty: z.number().nonnegative(),
  transitHours: z.number().nonnegative(),
  costInr: z.number().nonnegative(),
  receiverDaysBefore: z.number().nonnegative(),
  receiverDaysAfter: z.number().nonnegative(),
  donorDaysBefore: z.number().nonnegative().nullable(),
  donorDaysAfter: z.number().nonnegative().nullable(),
  unitsSavedFromExpiry: z.number().nonnegative(),
  reasons: z.array(z.string()),
});
/** Schema for a budgeted procurement order. */
export const BudgetedOrderSchema = z.object({
  facilityId: nonEmptyId,
  medicineId: nonEmptyId,
  ven: VenCategorySchema,
  risk: RiskTierSchema,
  daysLeft: z.number().nonnegative().nullable(),
  hasNoStockoutRisk: z.boolean(),
  safetyStock: z.number().nonnegative(),
  reorderPoint: z.number().nonnegative(),
  orderUpTo: z.number().nonnegative(),
  orderQty: z.number().nonnegative(),
  estimatedCostInr: z.number().nonnegative(),
  orderBy: IsoDateSchema.nullable(),
  status: z.enum(["funded", "deferred"]),
  shortfallInr: z.number().nonnegative(),
});
/** Schema for network-level summary totals. */
export const NetworkTotalsSchema = z.object({
  criticalCount: z.number().int().nonnegative(),
  warningCount: z.number().int().nonnegative(),
  unitsAtRiskOfExpiry: z.number().int().nonnegative(),
  unitsSavedByProposals: z.number().int().nonnegative(),
  totalOrderCostInr: z.number().nonnegative(),
  totalDeferredCostInr: z.number().nonnegative(),
});
/** Schema for the unified network analysis payload shared by server and client. */
export const NetworkAnalysisSchema = z.object({
  asOf: IsoDateSchema,
  rows: z.array(FacilityMedicineRowSchema),
  expiryActions: z.array(ExpiryActionSchema),
  proposals: z.array(TransferProposalSchema),
  orders: z.array(BudgetedOrderSchema),
  totals: NetworkTotalsSchema,
});
export type FacilityKind = z.infer<typeof FacilityKindSchema>;
export type VenCategory = z.infer<typeof VenCategorySchema>;
export type Facility = z.infer<typeof FacilitySchema>;
export type Medicine = z.infer<typeof MedicineSchema>;
export type Batch = z.infer<typeof BatchSchema>;
export type StockRecord = z.infer<typeof StockRecordSchema>;
export type Route = z.infer<typeof RouteSchema>;
export type Network = z.infer<typeof NetworkSchema>;
export type FacilityMedicineRow = z.infer<typeof FacilityMedicineRowSchema>;
export type NetworkTotals = z.infer<typeof NetworkTotalsSchema>;
export type NetworkAnalysis = z.infer<typeof NetworkAnalysisSchema>;
