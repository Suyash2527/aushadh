import { NextResponse } from "next/server";
import { z } from "zod";
import { ScenarioChangeSchema } from "@/lib/ai/schemas";
import { explainScenarioImpact } from "@/lib/ai/tasks";
import { buildNameBook } from "@/lib/ai/names";
import { analyzeNetwork } from "@/lib/analysis/network";
import { applyScenarioChange } from "@/lib/analysis/scenario-change";
import { enforceRateLimit, errorResponse, parseJsonBody } from "@/lib/http/request";
import { NetworkSchema } from "@/lib/schemas";

const ScenarioRequestSchema = z.object({
  network: NetworkSchema,
  change: ScenarioChangeSchema,
});

/** Compute before/after what-if analyses deterministically and return grounded AI explanation. */
export async function POST(request: Request): Promise<NextResponse> {
  const limited = enforceRateLimit(request);
  if (limited !== null) return limited;
  try {
    const body = await parseJsonBody(request, ScenarioRequestSchema);
    const before = analyzeNetwork(body.network);
    const after = analyzeNetwork(applyScenarioChange(body.network, body.change));
    const explanation = await explainScenarioImpact(
      before,
      after,
      body.change,
      buildNameBook(body.network),
    );
    return NextResponse.json({ before, after, explanation });
  } catch (error) {
    return errorResponse(error);
  }
}
