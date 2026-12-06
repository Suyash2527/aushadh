import { NextResponse } from "next/server";
import { isAiConfigured } from "@/lib/ai/client";
import { enforceRateLimit } from "@/lib/http/request";

/** Report service health and whether live Gemini credentials are configured. */
export async function GET(request: Request): Promise<NextResponse> {
  const limited = enforceRateLimit(request);
  if (limited !== null) return limited;
  return NextResponse.json({
    status: "ok",
    ai: isAiConfigured() ? "live" : "fallback",
  });
}
