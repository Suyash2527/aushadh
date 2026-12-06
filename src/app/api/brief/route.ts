import { NextResponse } from "next/server";
import { z } from "zod";
import { generateNetworkBrief } from "@/lib/ai/tasks";
import { buildNameBook } from "@/lib/ai/names";
import { analyzeNetwork } from "@/lib/analysis/network";
import { enforceRateLimit, errorResponse, parseJsonBody } from "@/lib/http/request";
import { NetworkSchema } from "@/lib/schemas";

const BriefRequestSchema = z.object({
  network: NetworkSchema,
  locale: z.enum(["en", "hi"]).optional(),
});

/** Generate a grounded executive brief (Gemini or deterministic fallback). */
export async function POST(request: Request): Promise<NextResponse> {
  const limited = enforceRateLimit(request);
  if (limited !== null) return limited;
  try {
    const body = await parseJsonBody(request, BriefRequestSchema);
    const analysis = analyzeNetwork(body.network);
    const brief = await generateNetworkBrief(
      analysis,
      buildNameBook(body.network),
      body.locale ?? "en",
    );
    return NextResponse.json(brief);
  } catch (error) {
    return errorResponse(error);
  }
}
