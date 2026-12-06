import { NextResponse } from "next/server";
import { z } from "zod";
import { analyzeNetwork } from "@/lib/analysis/network";
import { enforceRateLimit, errorResponse, parseJsonBody } from "@/lib/http/request";
import { NetworkSchema } from "@/lib/schemas";

const AnalyzeRequestSchema = z.object({
  network: NetworkSchema,
  budgetInr: z.number().nonnegative().optional(),
  approvedProposalIds: z.array(z.string().min(1)).max(500).optional(),
});

/** Run deterministic supply network analysis without invoking AI. */
export async function POST(request: Request): Promise<NextResponse> {
  const limited = enforceRateLimit(request);
  if (limited !== null) return limited;
  try {
    const body = await parseJsonBody(request, AnalyzeRequestSchema);
    const options = {
      ...(body.budgetInr !== undefined ? { budgetInr: body.budgetInr } : {}),
      ...(body.approvedProposalIds !== undefined
        ? { approvedProposalIds: body.approvedProposalIds }
        : {}),
    };
    return NextResponse.json(analyzeNetwork(body.network, options));
  } catch (error) {
    return errorResponse(error);
  }
}
