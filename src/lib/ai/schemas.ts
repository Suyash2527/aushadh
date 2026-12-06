import { z } from "zod";
import { BatchSchema, NetworkAnalysisSchema } from "../schemas";

const nonEmpty = z.string().trim().min(1);
/** Source indicator distinguishing live Gemini output from deterministic fallback. */
export const AiSourceSchema = z.enum(["gemini", "fallback"]);
/** Affected facility-medicine entry inside an AI brief. */
export const BriefAffectedSchema = z.object({
  facilityId: nonEmpty,
  medicineId: nonEmpty,
  daysLeft: z.number().nonnegative().nullable(),
});
/** Action item inside an AI brief. */
export const BriefActionSchema = z.object({ action: nonEmpty, why: nonEmpty, impact: nonEmpty });
/** Structured model output schema for /api/brief (max 5 items per list). */
export const BriefModelOutputSchema = z.object({
  headline: nonEmpty,
  causes: z.array(nonEmpty).max(5),
  affected: z.array(BriefAffectedSchema).max(5),
  actions: z.array(BriefActionSchema).max(5),
});
/** Full /api/brief API response schema. */
export const BriefResponseSchema = BriefModelOutputSchema.extend({ source: AiSourceSchema });
/** Structured model output schema for /api/ask. */
export const AskModelOutputSchema = z.object({
  answer: nonEmpty,
  citedRowIds: z.array(nonEmpty).max(20),
  isAnswerable: z.boolean(),
});
/** Full /api/ask API response schema. */
export const AskResponseSchema = AskModelOutputSchema.extend({ source: AiSourceSchema });
/** Discriminated union of supported what-if scenario changes. */
export const ScenarioChangeSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("demand_change"),
    facilityId: nonEmpty,
    medicineId: nonEmpty,
    percent: z.number().min(-90).max(300),
  }),
  z.object({ kind: z.literal("route_closed"), fromId: nonEmpty, toId: nonEmpty }),
  z.object({
    kind: z.literal("lead_time_change"),
    medicineId: nonEmpty,
    days: z.number().min(0).max(60),
  }),
]);
/** Structured model output schema for /api/scenario explanation. */
export const ScenarioExplanationOutputSchema = z.object({
  summary: nonEmpty,
  keyChanges: z.array(nonEmpty).max(5),
  recommendation: nonEmpty,
});
/** Full /api/scenario explanation payload including source. */
export const ScenarioExplanationSchema = ScenarioExplanationOutputSchema.extend({
  source: AiSourceSchema,
});
/** Full /api/scenario API response schema. */
export const ScenarioResponseSchema = z.object({
  before: NetworkAnalysisSchema,
  after: NetworkAnalysisSchema,
  explanation: ScenarioExplanationSchema,
});
/** Full /api/import API response schema. */
export const ImportResponseSchema = z.object({
  records: z.array(
    z.object({ facilityId: nonEmpty, medicineId: nonEmpty, batches: z.array(BatchSchema) }),
  ),
  errors: z.array(z.object({ row: z.number().int().min(1), message: z.string() })),
});
/** Full /api/health API response schema. */
export const HealthResponseSchema = z.object({
  status: z.literal("ok"),
  ai: z.enum(["live", "fallback"]),
});
export type BriefResponse = z.infer<typeof BriefResponseSchema>;
export type AskResponse = z.infer<typeof AskResponseSchema>;
export type ScenarioChange = z.infer<typeof ScenarioChangeSchema>;
export type ScenarioExplanation = z.infer<typeof ScenarioExplanationSchema>;
export type ScenarioResponse = z.infer<typeof ScenarioResponseSchema>;
export type ImportResponse = z.infer<typeof ImportResponseSchema>;
export type HealthResponse = z.infer<typeof HealthResponseSchema>;
