import { NextResponse } from "next/server";
import { z } from "zod";
import { answerNetworkQuestion } from "@/lib/ai/tasks";
import { buildNameBook } from "@/lib/ai/names";
import { analyzeNetwork } from "@/lib/analysis/network";
import { enforceRateLimit, errorResponse, parseJsonBody } from "@/lib/http/request";
import { NetworkSchema } from "@/lib/schemas";

const AskRequestSchema = z.object({
  network: NetworkSchema,
  question: z.string().trim().min(1).max(500),
});

/** Answer a user supply-chain question grounded in the analyzed network digest. */
export async function POST(request: Request): Promise<NextResponse> {
  const limited = enforceRateLimit(request);
  if (limited !== null) return limited;
  try {
    const body = await parseJsonBody(request, AskRequestSchema);
    const analysis = analyzeNetwork(body.network);
    const response = await answerNetworkQuestion(
      analysis,
      buildNameBook(body.network),
      body.question,
    );
    return NextResponse.json(response);
  } catch (error) {
    return errorResponse(error);
  }
}
