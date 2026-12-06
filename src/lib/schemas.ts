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
  dailyUsage: z
    .array(z.number().nonnegative())
    .min(MIN_USAGE_DAYS)
    .max(MAX_USAGE_DAYS),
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

/** Facility tier union type. */
export type FacilityKind = z.infer<typeof FacilityKindSchema>;

/** VEN essentiality category union type. */
export type VenCategory = z.infer<typeof VenCategorySchema>;

/** Facility entity inferred from FacilitySchema. */
export type Facility = z.infer<typeof FacilitySchema>;

/** Medicine entity inferred from MedicineSchema. */
export type Medicine = z.infer<typeof MedicineSchema>;

/** Batch entity inferred from BatchSchema. */
export type Batch = z.infer<typeof BatchSchema>;

/** StockRecord entity inferred from StockRecordSchema. */
export type StockRecord = z.infer<typeof StockRecordSchema>;

/** Route entity inferred from RouteSchema. */
export type Route = z.infer<typeof RouteSchema>;

/** Network entity inferred from NetworkSchema. */
export type Network = z.infer<typeof NetworkSchema>;
