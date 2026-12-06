import type { z } from "zod";
import type { AiSourceSchema } from "@/lib/ai/schemas";
import type { NetworkAnalysis } from "@/lib/schemas";

/** Where an AI response came from. */
export type AiSource = z.infer<typeof AiSourceSchema>;
/** One transfer proposal as it arrives in the analysis. */
export type Proposal = NetworkAnalysis["proposals"][number];
/** One stock-matrix row as it arrives in the analysis. */
export type AnalysisRow = NetworkAnalysis["rows"][number];
/** One expiry action as it arrives in the analysis. */
export type ExpiryActionRow = NetworkAnalysis["expiryActions"][number];
/** One budgeted order as it arrives in the analysis. */
export type OrderRow = NetworkAnalysis["orders"][number];
